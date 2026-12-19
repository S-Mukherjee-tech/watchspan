import { motion } from 'framer-motion';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatDurationCompact,
  formatSpeedLabel,
  splitDuration,
} from '../utils/format';

interface SpeedLabProps {
  totalDurationSeconds: number;
  speed: number;
  onSpeedChange: (speed: number) => void;
  accent: string;
  compact?: boolean;
}

const REQUIRED_PRESETS = [1, 1.5, 1.75, 2];
const QUICK_STOPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const DAILY_GOALS = [
  { label: '30m', value: 0.5 },
  { label: '1h', value: 1 },
  { label: '2h', value: 2 },
  { label: '3h', value: 3 },
];

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.85 };

export function SpeedLab({
  totalDurationSeconds,
  speed,
  onSpeedChange,
  accent,
  compact = false,
}: SpeedLabProps) {
  const [hoursPerDay, setHoursPerDay] = useState(1.5);
  const [scrubbing, setScrubbing] = useState(false);

  const clampedSpeed = Math.min(3, Math.max(0.5, speed));
  const adjustedSeconds = totalDurationSeconds / clampedSpeed;
  const savedSeconds = totalDurationSeconds - adjustedSeconds;
  const parts = splitDuration(adjustedSeconds);

  const sliderProgress = ((clampedSpeed - 0.5) / 2.5) * 100;
  const paceProgress = ((hoursPerDay - 0.5) / 7.5) * 100;

  const daysAtPace = hoursPerDay > 0 ? adjustedSeconds / (hoursPerDay * 3600) : 0;

  const nonStopFinishLabel = useMemo(() => {
    const finish = new Date(Date.now() + adjustedSeconds * 1000);
    const sameDay = finish.toDateString() === new Date().toDateString();
    const timeStr = finish.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    if (sameDay) return `Today at ${timeStr}`;
    const dayStr = finish.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    return `${dayStr} at ${timeStr}`;
  }, [adjustedSeconds]);

  const finishDate = new Date(Date.now() + Math.ceil(Math.max(1, daysAtPace)) * 86400 * 1000);
  const formattedFinishDate = finishDate.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: finishDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });

  const nudgeSpeed = (delta: number) => {
    const next = Math.round((clampedSpeed + delta) * 20) / 20;
    onSpeedChange(Math.min(3, Math.max(0.5, next)));
  };

  return (
    <section
      aria-label="Playback speed planner"
      className="liquid-panel rounded-[32px] p-6 sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-slate-900 dark:text-white sm:text-2xl">
            Playback speed planner
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300/80">
            Choose a preset or glide from 0.5× to 3.0× in 0.05× increments.
          </p>
        </div>

        {Math.abs(clampedSpeed - 1) > 0.001 && (
          <button
            type="button"
            onClick={() => onSpeedChange(1)}
            className="glass-chip inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to 1×
          </button>
        )}
      </div>

      {/* 4 required preset cards with proportional runtime bars */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {REQUIRED_PRESETS.map((preset) => {
          const isSelected = Math.abs(clampedSpeed - preset) < 0.01;
          const secs = totalDurationSeconds / preset;
          const saved = totalDurationSeconds - secs;
          const pctSaved =
            totalDurationSeconds > 0 ? Math.round((saved / totalDurationSeconds) * 100) : 0;
          const widthRatio = Math.max(18, Math.round((1 / preset) * 100));

          return (
            <motion.button
              key={preset}
              type="button"
              whileTap={{ scale: 0.98 }}
              whileHover={{ y: -2 }}
              transition={SPRING}
              onClick={() => onSpeedChange(preset)}
              className={`group relative flex h-full flex-col items-start justify-between overflow-hidden rounded-[24px] p-4 text-left transition-colors duration-200 sm:p-5 ${
                isSelected
                  ? 'bg-slate-900/92 text-white shadow-[0_18px_38px_-16px_rgba(15,23,42,0.52)] dark:bg-white/95 dark:text-slate-950 dark:shadow-[0_18px_38px_-16px_rgba(255,255,255,0.3)]'
                  : 'glass-chip text-slate-900 dark:text-slate-100'
              }`}
            >
              <span
                className={`font-num text-xs font-semibold tabular ${
                  isSelected
                    ? 'text-white/75 dark:text-slate-600'
                    : 'text-slate-600 dark:text-slate-300/80'
                }`}
              >
                {formatSpeedLabel(preset)} speed
              </span>

              <span className="mt-2 font-num text-lg font-semibold tracking-[-0.025em] tabular sm:text-[21px]">
                {formatDurationCompact(secs)}
              </span>

              <div
                className={`mt-3 h-1.5 w-full overflow-hidden rounded-full ${
                  isSelected
                    ? 'bg-white/20 dark:bg-slate-900/15'
                    : 'bg-slate-900/[0.09] dark:bg-white/[0.12]'
                }`}
              >
                <motion.div
                  initial={false}
                  animate={{ scaleX: widthRatio / 100 }}
                  transition={SPRING}
                  className="h-full w-full origin-left rounded-full"
                  style={{
                    backgroundColor: accent,
                    opacity: isSelected ? 1 : 0.78,
                  }}
                />
              </div>

              <span
                className={`mt-2.5 text-xs tabular ${
                  isSelected
                    ? 'text-white/80 dark:text-slate-600'
                    : 'text-slate-600 dark:text-slate-300/80'
                }`}
              >
                {saved > 0
                  ? `Saves ${formatDurationCompact(saved)} · ${pctSaved}%`
                  : 'Original runtime'}
              </span>
            </motion.button>
          );
        })}
      </div>

      <div className="my-7 h-px w-full bg-slate-900/[0.08] dark:bg-white/[0.10]" />

      {/* Interactive liquid slider + live floating thumb bubble */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Custom playback speed
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => nudgeSpeed(-0.05)}
                disabled={clampedSpeed <= 0.5}
                aria-label="Decrease playback speed by 0.05x"
                className="glass-chip flex h-8 w-8 items-center justify-center rounded-full text-slate-800 disabled:opacity-35 dark:text-slate-100"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[74px] rounded-full accent-tint px-3 py-1 text-center font-num text-[15px] font-semibold tracking-[-0.015em] tabular">
                {clampedSpeed.toFixed(2).replace(/0$/, '')}×
              </span>
              <button
                type="button"
                onClick={() => nudgeSpeed(0.05)}
                disabled={clampedSpeed >= 3}
                aria-label="Increase playback speed by 0.05x"
                className="glass-chip flex h-8 w-8 items-center justify-center rounded-full text-slate-800 disabled:opacity-35 dark:text-slate-100"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative pt-1">
            {scrubbing && (
              <div
                className="pointer-events-none absolute -top-9 z-10 -translate-x-1/2 rounded-full bg-slate-900 px-2.5 py-1 font-num text-xs font-semibold text-white shadow-lg dark:bg-white dark:text-slate-950 tabular"
                style={{ left: `calc(${sliderProgress}% + ${15 - sliderProgress * 0.3}px)` }}
              >
                {clampedSpeed.toFixed(2).replace(/0$/, '')}×
              </div>
            )}
            <input
              type="range"
              min={0.5}
              max={3}
              step={0.05}
              value={clampedSpeed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              onPointerDown={() => setScrubbing(true)}
              onPointerUp={() => setScrubbing(false)}
              onPointerCancel={() => setScrubbing(false)}
              onBlur={() => setScrubbing(false)}
              aria-label="Custom playback speed slider"
              className="liquid-slider"
              style={{
                background: `linear-gradient(90deg, ${accent} 0%, ${accent} ${sliderProgress}%, rgba(148, 163, 184, 0.34) ${sliderProgress}%, rgba(148, 163, 184, 0.34) 100%)`,
              }}
            />
          </div>

          <div className="mt-2.5 flex justify-between px-0.5 font-num text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular">
            <span>0.5×</span>
            <span>1.0×</span>
            <span>1.5×</span>
            <span>2.0×</span>
            <span>2.5×</span>
            <span>3.0×</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {QUICK_STOPS.map((stop) => {
              const active = Math.abs(clampedSpeed - stop) < 0.01;
              return (
                <button
                  key={stop}
                  type="button"
                  onClick={() => onSpeedChange(stop)}
                  className={`rounded-full px-3 py-1.5 font-num text-xs font-medium transition-colors tabular whitespace-nowrap shrink-0 ${
                    active
                      ? 'accent-tint font-semibold'
                      : 'text-slate-700 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  {formatSpeedLabel(stop)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Hero segmented readout */}
        <div className="flex flex-col justify-center lg:col-span-5 lg:border-l lg:border-slate-900/[0.08] lg:pl-8 dark:lg:border-white/[0.10]">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300/80">
            Total time at {clampedSpeed.toFixed(2).replace(/0$/, '')}×
          </p>
          <motion.div
            key={`${parts.days}-${parts.hours}-${parts.minutes}-${parts.seconds}`}
            initial={{ opacity: 0.78, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:gap-x-5"
          >
            {parts.days > 0 && (
              <TimeUnit value={parts.days} unit={parts.days === 1 ? 'day' : 'days'} />
            )}
            <TimeUnit
              value={parts.hours}
              unit={parts.hours === 1 ? 'hr' : 'hrs'}
              pad={parts.days > 0}
            />
            <TimeUnit value={parts.minutes} unit={parts.minutes === 1 ? 'min' : 'mins'} pad />
            <TimeUnit value={parts.seconds} unit={parts.seconds === 1 ? 'sec' : 'secs'} pad />
          </motion.div>

          <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 tabular">
            {savedSeconds > 1 ? (
              <>
                Saves{' '}
                <span className="font-semibold text-slate-950 dark:text-white">
                  {formatDurationCompact(savedSeconds)}
                </span>{' '}
                versus normal speed.
              </>
            ) : savedSeconds < -1 ? (
              <>
                Adds{' '}
                <span className="font-semibold text-slate-950 dark:text-white">
                  {formatDurationCompact(Math.abs(savedSeconds))}
                </span>{' '}
                versus normal speed.
              </>
            ) : (
              'Baseline normal playback speed.'
            )}
          </p>
          {adjustedSeconds > 0 && (
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 tabular">
              Watch non-stop from now: finish around{' '}
              <span className="font-medium text-slate-900 dark:text-slate-200">
                {nonStopFinishLabel}
              </span>
            </p>
          )}
        </div>
      </div>

      {!compact && (
        <>
          <div className="my-7 h-px w-full bg-slate-900/[0.08] dark:bg-white/[0.10]" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  Daily watch goal
                </span>
                <div className="flex items-center gap-1.5">
                  {DAILY_GOALS.map((g) => {
                    const active = Math.abs(hoursPerDay - g.value) < 0.01;
                    return (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => setHoursPerDay(g.value)}
                        className={`rounded-full px-2.5 py-1 font-num text-xs font-medium transition-colors tabular ${
                          active
                            ? 'accent-tint font-semibold'
                            : 'text-slate-600 hover:bg-white/50 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                  <span className="ml-2 font-num text-sm font-semibold tracking-[-0.015em] text-slate-900 dark:text-white tabular">
                    {hoursPerDay.toFixed(1)}h/day
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0.5}
                max={8}
                step={0.5}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                aria-label="Daily watching hours"
                className="liquid-slider"
                style={{
                  background: `linear-gradient(90deg, ${accent} 0%, ${accent} ${paceProgress}%, rgba(148, 163, 184, 0.34) ${paceProgress}%, rgba(148, 163, 184, 0.34) 100%)`,
                }}
              />
              <div className="mt-2 flex justify-between font-num text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular">
                <span>0.5 hr</span>
                <span>2 hrs</span>
                <span>4 hrs</span>
                <span>6 hrs</span>
                <span>8 hrs</span>
              </div>
            </div>
            <div className="flex flex-col md:col-span-5 md:border-l md:border-slate-900/[0.08] md:pl-8 dark:md:border-white/[0.10]">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300/80">
                Estimated completion
              </span>
              <span className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white tabular">
                {daysAtPace < 1
                  ? 'Same day'
                  : `${daysAtPace < 10 ? daysAtPace.toFixed(1) : Math.ceil(daysAtPace)} days`}
              </span>
              <span className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular">
                At {hoursPerDay.toFixed(1)} hrs/day · finish around{' '}
                {daysAtPace < 1 ? 'today' : formattedFinishDate}
              </span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function TimeUnit({ value, unit, pad = false }: { value: number; unit: string; pad?: boolean }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="font-num text-[34px] font-semibold leading-none tracking-[-0.035em] text-slate-950 dark:text-white tabular sm:text-[42px]">
        {pad ? String(value).padStart(2, '0') : value}
      </span>
      <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{unit}</span>
    </div>
  );
}
