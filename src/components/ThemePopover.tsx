import { AnimatePresence, motion } from 'framer-motion';
import { Check, Grid3x3, Layers, Minus, Monitor, Moon, Snowflake, Sun, Waves, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { BackdropStyle, GlassIntensity, ThemeMode } from '../types/playlist';
import { THEME_PRESETS } from '../utils/theme';

interface ThemePopoverProps {
  open: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  onThemeModeChange: (mode: ThemeMode) => void;
  accentId: string;
  customAccent: string;
  onSelectPreset: (id: string) => void;
  onCustomAccentChange: (hex: string) => void;
  glassIntensity: GlassIntensity;
  onGlassIntensityChange: (intensity: GlassIntensity) => void;
  backdropStyle: BackdropStyle;
  onBackdropStyleChange: (style: BackdropStyle) => void;
  winterMode: boolean;
  onWinterModeChange: (enabled: boolean) => void;
}

const MODE_OPTIONS: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'Auto', icon: Monitor },
];

const GLASS_OPTIONS: Array<{ id: GlassIntensity; label: string }> = [
  { id: 'subtle', label: 'Clear' },
  { id: 'balanced', label: 'Frosted' },
  { id: 'liquid', label: 'Deep' },
];

const BACKDROP_OPTIONS: Array<{
  id: BackdropStyle;
  label: string;
  hint: string;
  icon: typeof Sun;
}> = [
  { id: 'glass', label: 'Glass', hint: 'Parallax photo', icon: Layers },
  { id: 'spotlight', label: 'Spotlight', hint: 'Interactive grid', icon: Grid3x3 },
  { id: 'silk', label: 'Mesh', hint: 'Soft color drift', icon: Waves },
  { id: 'pure', label: 'Minimal', hint: 'Quiet gradient', icon: Minus },
];

const SPRING = { type: 'spring' as const, stiffness: 460, damping: 34, mass: 0.85 };

export function ThemePopover({
  open,
  onClose,
  themeMode,
  onThemeModeChange,
  accentId,
  customAccent,
  onSelectPreset,
  onCustomAccentChange,
  glassIntensity,
  onGlassIntensityChange,
  backdropStyle,
  onBackdropStyleChange,
  winterMode,
  onWinterModeChange,
}: ThemePopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (!target.closest('[data-theme-trigger]')) {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, y: -10, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.95 }}
          transition={SPRING}
          role="dialog"
          aria-label="Appearance settings"
          className="liquid-panel-strong fixed right-3 top-[78px] z-50 max-h-[calc(100dvh-96px)] w-[320px] max-w-[calc(100vw-1.5rem)] origin-top-right overflow-y-auto rounded-[26px] p-5 sm:right-6 sm:top-[84px]"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Appearance
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Mode, background & accent
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close appearance menu"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.1] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mode selector */}
          <div className="mb-4">
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Mode
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-900/[0.06] p-1 dark:bg-white/[0.07]">
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = themeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onThemeModeChange(opt.id)}
                    className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="themeModeActiveLens"
                        transition={SPRING}
                        className="liquid-lens absolute inset-0 rounded-xl"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Backdrop style selector (2x2 clean grid) */}
          <div className="mb-4">
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Background
            </p>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-900/[0.06] p-1.5 dark:bg-white/[0.07]">
              {BACKDROP_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = backdropStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onBackdropStyleChange(opt.id)}
                    className={`relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="backdropStyleActiveLens"
                        transition={SPRING}
                        className="liquid-lens absolute inset-0 rounded-xl"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0 opacity-80" />
                    <span className="relative z-10 min-w-0 leading-tight">
                      <span className="block text-xs font-medium">{opt.label}</span>
                      <span className="block text-[10px] opacity-65">{opt.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent presets */}
          <div className="mb-4">
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Accent
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {THEME_PRESETS.map((preset) => {
                const active = accentId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    title={`${preset.name} — ${preset.description}`}
                    className={`group flex flex-col items-center gap-1.5 rounded-2xl py-2 px-1 transition-all ${
                      active
                        ? 'bg-slate-900/[0.06] dark:bg-white/[0.09]'
                        : 'hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:scale-105"
                      style={{
                        background: `linear-gradient(145deg, ${preset.accent}, ${preset.secondary})`,
                        boxShadow: active
                          ? `0 6px 14px -4px ${preset.accent}aa, inset 0 1px 0 rgba(255,255,255,0.45)`
                          : 'inset 0 1px 0 rgba(255,255,255,0.35)',
                      }}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-white drop-shadow-sm" />}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="mt-2.5 flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.045] dark:text-slate-300 dark:hover:bg-white/[0.06]">
              <span>Custom tint</span>
              <span className="flex items-center gap-2.5">
                <span className="font-num text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular">
                  {customAccent.toUpperCase()}
                </span>
                <span
                  className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-white/60 shadow-sm dark:border-white/25"
                  style={{ backgroundColor: customAccent }}
                >
                  <input
                    type="color"
                    value={customAccent}
                    onChange={(e) => onCustomAccentChange(e.target.value)}
                    aria-label="Pick custom accent color"
                    className="h-10 w-10 cursor-pointer opacity-0"
                  />
                </span>
              </span>
            </label>
          </div>

          <div className="mb-3.5 h-px bg-slate-900/[0.07] dark:bg-white/[0.09]" />

          {/* Glass surface density */}
          <div>
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Glass surface
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-900/[0.06] p-1 dark:bg-white/[0.07]">
              {GLASS_OPTIONS.map((opt) => {
                const active = glassIntensity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onGlassIntensityChange(opt.id)}
                    className={`relative rounded-xl px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="glassIntensityActiveLens"
                        transition={SPRING}
                        className="liquid-lens absolute inset-0 rounded-xl"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="my-3.5 h-px bg-slate-900/[0.07] dark:bg-white/[0.09]" />

          {/* Seasonal Winter Snowfall toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={winterMode}
            onClick={() => onWinterModeChange(!winterMode)}
            className="flex w-full items-center justify-between gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-slate-900/[0.045] dark:hover:bg-white/[0.06]"
          >
            <span className="flex items-center gap-2.5">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  winterMode
                    ? 'bg-sky-400/20 text-sky-600 dark:bg-sky-300/20 dark:text-sky-200'
                    : 'bg-slate-900/[0.06] text-slate-500 dark:bg-white/[0.08] dark:text-slate-400'
                }`}
              >
                <Snowflake className={`h-3.5 w-3.5 ${winterMode ? 'animate-[spin_14s_linear_infinite]' : ''}`} />
              </span>
              <span className="leading-tight">
                <span className="block text-xs font-medium text-slate-800 dark:text-slate-100">
                  Winter snowfall
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                  Seasonal frost &amp; drifting snow
                </span>
              </span>
            </span>

            <span
              className={`relative flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                winterMode
                  ? 'bg-sky-500 dark:bg-sky-400'
                  : 'bg-slate-900/15 dark:bg-white/15'
              }`}
            >
              <motion.span
                layout
                transition={SPRING}
                className={`h-5 w-5 rounded-full bg-white shadow-sm ${
                  winterMode ? 'ml-auto' : 'mr-auto'
                }`}
              />
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
