import { memo, useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PlaylistVideo } from '../types/playlist';
import {
  formatCompactNumber,
  formatDurationCompact,
  formatNumber,
  formatSpeedLabel,
} from '../utils/format';

interface ChartsPanelProps {
  videos: PlaylistVideo[];
  totalDurationSeconds: number;
  speed: number;
  accent: string;
  secondary: string;
  isDark: boolean;
  showAll?: boolean;
}

const BUCKETS = [
  { label: '< 5m', min: 0, max: 300 },
  { label: '5–15m', min: 300, max: 900 },
  { label: '15–30m', min: 900, max: 1800 },
  { label: '30–60m', min: 1800, max: 3600 },
  { label: '1–2h', min: 3600, max: 7200 },
  { label: '2h+', min: 7200, max: Infinity },
];

type DistributionMetric = 'count' | 'duration';

interface TooltipCardProps {
  title: string;
  rows: Array<{ label: string; value: string; color?: string; emphasize?: boolean }>;
  footer?: string;
}

function GlassTooltip({ title, rows, footer }: TooltipCardProps) {
  return (
    <div className="min-w-[180px] max-w-[260px] rounded-2xl border border-slate-900/[0.08] bg-white/95 px-3.5 py-2.5 text-xs text-slate-800 shadow-[0_18px_38px_-14px_rgba(15,23,42,0.28)] backdrop-blur-xl dark:border-white/[0.14] dark:bg-slate-900/95 dark:text-slate-100">
      <p className="mb-1.5 line-clamp-2 font-display text-[12px] font-semibold leading-snug text-slate-950 dark:text-white">
        {title}
      </p>
      <div className="space-y-1">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              {row.color && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
              )}
              {row.label}
            </span>
            <span
              className={`font-num tabular ${
                row.emphasize
                  ? 'font-semibold text-slate-950 dark:text-white'
                  : 'font-medium text-slate-700 dark:text-slate-200'
              }`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
      {footer && (
        <p className="mt-2 border-t border-slate-900/[0.07] pt-1.5 text-[11px] text-slate-500 dark:border-white/[0.09] dark:text-slate-400">
          {footer}
        </p>
      )}
    </div>
  );
}

function ChartsPanelInner({
  videos,
  totalDurationSeconds,
  speed,
  accent,
  secondary,
  isDark,
  showAll = true,
}: ChartsPanelProps) {
  const uid = useId();
  const speedGradId = `ws-speed-grad-${uid}`;
  const speedStrokeId = `ws-speed-stroke-${uid}`;
  const distGradAId = `ws-dist-a-${uid}`;
  const distGradBId = `ws-dist-b-${uid}`;
  const cumGapId = `ws-cum-gap-${uid}`;
  const viewTopGradId = `ws-view-top-${uid}`;
  const viewRestGradId = `ws-view-rest-${uid}`;

  const [distMetric, setDistMetric] = useState<DistributionMetric>('count');

  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(255,255,255,0.065)' : 'rgba(15,23,42,0.065)';
  const cursorFill = isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.04)';
  const labelColor = isDark ? '#cbd5e1' : '#334155';
  const axisTick = { fill: axisColor, fontSize: 11, fontFamily: 'var(--font-num)' };

  // 1. High-resolution playback speed curve including exact selected speed
  const speedCurveData = useMemo(() => {
    const basePoints = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3];
    const hasExact = basePoints.some((p) => Math.abs(p - speed) < 0.01);
    const points = hasExact
      ? basePoints
      : [...basePoints, Number(speed.toFixed(2))].sort((a, b) => a - b);

    return points.map((s) => {
      const secs = totalDurationSeconds / s;
      const saved = totalDurationSeconds - secs;
      return {
        speed: s,
        label: `${Number.isInteger(s) ? s : s.toFixed(2).replace(/0$/, '')}×`,
        hours: Number((secs / 3600).toFixed(2)),
        seconds: secs,
        savedSeconds: saved,
        pctChange: totalDurationSeconds > 0 ? Math.round((saved / totalDurationSeconds) * 100) : 0,
      };
    });
  }, [totalDurationSeconds, speed]);

  const activeSpeedPoint = useMemo(
    () =>
      speedCurveData.reduce((best, p) =>
        Math.abs(p.speed - speed) < Math.abs(best.speed - speed) ? p : best
      ),
    [speedCurveData, speed]
  );

  // 2. Duration distribution brackets with share percentage
  const distributionData = useMemo(() => {
    const totalCount = Math.max(1, videos.length);
    const totalDur = Math.max(1, totalDurationSeconds);
    return BUCKETS.map((b) => {
      const matching = videos.filter(
        (v) => v.durationSeconds >= b.min && v.durationSeconds < b.max
      );
      const totalSeconds = matching.reduce((s, v) => s + v.durationSeconds, 0);
      const hours = Number((totalSeconds / 3600).toFixed(2));
      const shareCountPct = Math.round((matching.length / totalCount) * 100);
      const shareDurPct = Math.round((totalSeconds / totalDur) * 100);
      return {
        bucket: b.label,
        count: matching.length,
        totalSeconds,
        hours,
        minutes: Math.round(totalSeconds / 60),
        shareCountPct,
        shareDurPct,
        barLabel:
          distMetric === 'count'
            ? matching.length > 0
              ? String(matching.length)
              : ''
            : totalSeconds > 0
              ? hours >= 1
                ? `${hours.toFixed(1)}h`
                : `${Math.max(1, Math.round(totalSeconds / 60))}m`
              : '',
      };
    });
  }, [videos, totalDurationSeconds, distMetric]);

  const dominantBucket = useMemo(() => {
    if (videos.length === 0) return null;
    return distributionData.reduce((best, b) => {
      const curVal = distMetric === 'count' ? b.count : b.totalSeconds;
      const bestVal = distMetric === 'count' ? best.count : best.totalSeconds;
      return curVal > bestVal ? b : best;
    });
  }, [distributionData, distMetric, videos.length]);

  // 3. Cumulative watch time progression with time-saved band
  const cumulativeData = useMemo(() => {
    if (videos.length === 0) return [];
    let running = 0;
    const raw = videos.map((v, idx) => {
      running += v.durationSeconds;
      const adj = running / speed;
      const low = Math.min(running, adj);
      const high = Math.max(running, adj);
      return {
        pos: idx + 1,
        label: `#${v.index}`,
        title: v.title,
        normalHours: Number((running / 3600).toFixed(2)),
        speedHours: Number((adj / 3600).toFixed(2)),
        savedBand: [Number((low / 3600).toFixed(2)), Number((high / 3600).toFixed(2))] as [number, number],
        normalSeconds: running,
        speedSeconds: adj,
      };
    });
    if (raw.length <= 64) return raw;
    const step = Math.ceil(raw.length / 64);
    return raw.filter((_, idx) => idx === 0 || idx === raw.length - 1 || idx % step === 0);
  }, [videos, speed]);

  const lastCumPoint = cumulativeData[cumulativeData.length - 1];
  const totalSavedAtSpeed = totalDurationSeconds - totalDurationSeconds / speed;

  // 4. Top viewed videos ranked with share of views
  const { topViewedData, totalViewsInPlaylist } = useMemo(() => {
    const withViews = videos.filter(
      (v): v is PlaylistVideo & { views: number } => typeof v.views === 'number' && v.views >= 0
    );
    const totalViews = withViews.reduce((s, v) => s + v.views, 0);
    const sorted = [...withViews]
      .sort((a, b) => b.views - a.views)
      .slice(0, 8)
      .map((v, rank) => ({
        rank: rank + 1,
        shortTitle: v.title.length > 26 ? `${v.title.slice(0, 25)}…` : v.title,
        fullTitle: v.title,
        views: v.views,
        compactViews: formatCompactNumber(v.views),
        sharePct: totalViews > 0 ? Math.round((v.views / totalViews) * 100) : 0,
        durationSeconds: v.durationSeconds,
      }));
    return { topViewedData: sorted, totalViewsInPlaylist: totalViews };
  }, [videos]);

  const topViewsChartHeight = Math.max(248, topViewedData.length * 36 + 32);

  const speedSummary = useMemo(
    () => [
      { label: '0.5×', value: formatDurationCompact(totalDurationSeconds / 0.5) },
      { label: '1×', value: formatDurationCompact(totalDurationSeconds) },
      { label: formatSpeedLabel(speed), value: formatDurationCompact(totalDurationSeconds / speed), highlight: true },
      { label: '3×', value: formatDurationCompact(totalDurationSeconds / 3) },
    ],
    [totalDurationSeconds, speed]
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Watch time curve across playback speeds */}
      <div className="liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-slate-950 dark:text-white">
              Watch time by playback speed
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Total hours from 0.5× to 3× with active marker at {formatSpeedLabel(speed)}
            </p>
          </div>
          <span className="accent-tint rounded-full px-3 py-1 font-num text-xs font-semibold tabular">
            {totalSavedAtSpeed > 1
              ? `Saves ${formatDurationCompact(totalSavedAtSpeed)}`
              : totalSavedAtSpeed < -1
                ? `+${formatDurationCompact(Math.abs(totalSavedAtSpeed))}`
                : '1× Baseline'}
          </span>
        </div>

        <div className="h-[248px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={speedCurveData} margin={{ top: 14, right: 14, left: -10, bottom: 2 }}>
              <defs>
                <linearGradient id={speedGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accent} stopOpacity={isDark ? 0.42 : 0.34} />
                  <stop offset="55%" stopColor={secondary} stopOpacity={isDark ? 0.14 : 0.1} />
                  <stop offset="100%" stopColor={accent} stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id={speedStrokeId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={secondary} />
                  <stop offset="55%" stopColor={accent} />
                  <stop offset="100%" stopColor={secondary} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 4" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                minTickGap={16}
                dy={6}
              />
              <YAxis
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(val) => `${Number(val).toFixed(val >= 10 ? 0 : 1)}h`}
              />
              <Tooltip
                cursor={{ stroke: secondary, strokeDasharray: '4 4', strokeOpacity: 0.55 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as (typeof speedCurveData)[number];
                  return (
                    <GlassTooltip
                      title={`At ${p.label} playback speed`}
                      rows={[
                        { label: 'Total time', value: formatDurationCompact(p.seconds), color: accent, emphasize: true },
                        {
                          label: p.savedSeconds >= 0 ? 'Time saved' : 'Extra time',
                          value:
                            Math.abs(p.savedSeconds) < 1
                              ? 'Baseline (1×)'
                              : `${formatDurationCompact(Math.abs(p.savedSeconds))}${p.pctChange !== 0 ? ` (${Math.abs(p.pctChange)}%)` : ''}`,
                          color: secondary,
                        },
                      ]}
                      footer={`${p.hours.toFixed(2)} hours total`}
                    />
                  );
                }}
              />
              <ReferenceLine
                x={activeSpeedPoint.label}
                stroke={accent}
                strokeDasharray="3 4"
                strokeOpacity={0.55}
                strokeWidth={1.5}
              />
              <Area
                type="monotone"
                dataKey="hours"
                stroke={`url(#${speedStrokeId})`}
                strokeWidth={2.75}
                fillOpacity={1}
                fill={`url(#${speedGradId})`}
                animationDuration={420}
                activeDot={{
                  r: 6,
                  fill: accent,
                  stroke: isDark ? '#0f172a' : '#ffffff',
                  strokeWidth: 2.5,
                }}
              />
              <ReferenceDot
                x={activeSpeedPoint.label}
                y={activeSpeedPoint.hours}
                r={5.5}
                fill={accent}
                stroke={isDark ? '#0f172a' : '#ffffff'}
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Clean compact summary footer */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-900/[0.07] pt-3.5 sm:grid-cols-4 dark:border-white/[0.08]">
          {speedSummary.map((item) => (
            <div key={item.label} className="min-w-0">
              <p className="font-num text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.label}
              </p>
              <p
                className={`mt-0.5 truncate font-num text-xs font-semibold tabular ${
                  item.highlight ? 'accent-text' : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Duration distribution with Count / Time toggle */}
      <div className="liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-slate-950 dark:text-white">
              Video length distribution
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {distMetric === 'count'
                ? 'Number of videos per duration bracket'
                : 'Total runtime contributed by each bracket'}
            </p>
          </div>
          <div className="flex items-center rounded-full bg-slate-900/[0.06] p-0.5 text-[11px] font-medium dark:bg-white/[0.08]">
            {(['count', 'duration'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDistMetric(mode)}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  distMetric === mode
                    ? 'liquid-lens text-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {mode === 'count' ? 'Videos' : 'Hours'}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[248px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={distributionData} margin={{ top: 22, right: 10, left: -14, bottom: 2 }}>
              <defs>
                <linearGradient id={distGradAId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={accent} stopOpacity={0.96} />
                  <stop offset="100%" stopColor={accent} stopOpacity={0.42} />
                </linearGradient>
                <linearGradient id={distGradBId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={secondary} stopOpacity={0.96} />
                  <stop offset="100%" stopColor={secondary} stopOpacity={0.42} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 4" stroke={gridColor} vertical={false} />
              <XAxis dataKey="bucket" tick={axisTick} axisLine={false} tickLine={false} dy={6} />
              <YAxis
                allowDecimals={distMetric === 'duration'}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                width={42}
                tickFormatter={(v) => (distMetric === 'duration' ? `${v}h` : String(v))}
              />
              <Tooltip
                cursor={{ fill: cursorFill, radius: 10 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as (typeof distributionData)[number];
                  return (
                    <GlassTooltip
                      title={`${p.bucket} bracket`}
                      rows={[
                        {
                          label: 'Videos',
                          value: `${p.count} (${p.shareCountPct}%)`,
                          color: accent,
                          emphasize: distMetric === 'count',
                        },
                        {
                          label: 'Total runtime',
                          value: `${formatDurationCompact(p.totalSeconds)} (${p.shareDurPct}%)`,
                          color: secondary,
                          emphasize: distMetric === 'duration',
                        },
                      ]}
                    />
                  );
                }}
              />
              <Bar
                dataKey={distMetric === 'count' ? 'count' : 'hours'}
                radius={[11, 11, 4, 4]}
                maxBarSize={48}
                animationDuration={400}
              >
                {distributionData.map((entry, idx) => (
                  <Cell
                    key={entry.bucket}
                    fill={idx % 2 === 0 ? `url(#${distGradAId})` : `url(#${distGradBId})`}
                    fillOpacity={entry.count > 0 ? 1 : 0.16}
                  />
                ))}
                <LabelList
                  dataKey="barLabel"
                  position="top"
                  offset={6}
                  style={{
                    fill: labelColor,
                    fontSize: 11,
                    fontWeight: 600,
                    fontFamily: 'var(--font-num)',
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.07] pt-3.5 text-xs text-slate-600 dark:border-white/[0.08] dark:text-slate-400">
          {dominantBucket && dominantBucket.count > 0 ? (
            <>
              <span>
                Most common bracket:{' '}
                <strong className="font-semibold text-slate-950 dark:text-white">
                  {dominantBucket.bucket}
                </strong>
              </span>
              <span className="font-num tabular">
                {distMetric === 'count'
                  ? `${dominantBucket.count} videos · ${dominantBucket.shareCountPct}% of playlist`
                  : `${formatDurationCompact(dominantBucket.totalSeconds)} · ${dominantBucket.shareDurPct}% of runtime`}
              </span>
            </>
          ) : (
            <span>No video durations available.</span>
          )}
        </div>
      </div>

      {showAll && (
        <>
          {/* 3. Cumulative watch time with shaded savings band */}
          <div
            className={`liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7 ${
              topViewedData.length === 0 ? 'lg:col-span-2' : ''
            }`}
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-slate-950 dark:text-white">
                  Cumulative watch time
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Running total across playlist order · shaded gap shows time saved
                </p>
              </div>
              <div className="flex items-center gap-3.5 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                  1×
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
                  {formatSpeedLabel(speed)}
                </span>
              </div>
            </div>

            <div className="h-[264px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={cumulativeData} margin={{ top: 12, right: 14, left: -10, bottom: 2 }}>
                  <defs>
                    <linearGradient id={cumGapId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={accent} stopOpacity={isDark ? 0.24 : 0.16} />
                      <stop offset="100%" stopColor={secondary} stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 4" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={axisTick}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={26}
                    dy={6}
                  />
                  <YAxis
                    tick={axisTick}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(val) => `${Number(val).toFixed(val >= 10 ? 0 : 1)}h`}
                  />
                  <Tooltip
                    cursor={{ stroke: secondary, strokeDasharray: '4 4', strokeOpacity: 0.5 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as (typeof cumulativeData)[number];
                      const diff = p.normalSeconds - p.speedSeconds;
                      return (
                        <GlassTooltip
                          title={`#${p.pos} · ${p.title}`}
                          rows={[
                            { label: 'At 1×', value: formatDurationCompact(p.normalSeconds), color: '#94a3b8' },
                            {
                              label: `At ${formatSpeedLabel(speed)}`,
                              value: formatDurationCompact(p.speedSeconds),
                              color: accent,
                              emphasize: true,
                            },
                            ...(Math.abs(diff) > 1
                              ? [
                                  {
                                    label: diff > 0 ? 'Saved so far' : 'Extra so far',
                                    value: formatDurationCompact(Math.abs(diff)),
                                    color: secondary,
                                  },
                                ]
                              : []),
                          ]}
                        />
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="savedBand"
                    stroke="none"
                    fill={`url(#${cumGapId})`}
                    fillOpacity={1}
                    isAnimationActive={false}
                    tooltipType="none"
                  />
                  <Line
                    type="monotone"
                    dataKey="normalHours"
                    stroke={isDark ? '#64748b' : '#94a3b8'}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    animationDuration={400}
                  />
                  <Line
                    type="monotone"
                    dataKey="speedHours"
                    stroke={accent}
                    strokeWidth={2.75}
                    dot={false}
                    animationDuration={420}
                    activeDot={{
                      r: 5,
                      fill: accent,
                      stroke: isDark ? '#0f172a' : '#ffffff',
                      strokeWidth: 2,
                    }}
                  />
                  {lastCumPoint && (
                    <ReferenceDot
                      x={lastCumPoint.label}
                      y={lastCumPoint.speedHours}
                      r={4.5}
                      fill={accent}
                      stroke={isDark ? '#0f172a' : '#ffffff'}
                      strokeWidth={2}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Top most-viewed videos with gradient bars & inline view labels */}
          {topViewedData.length > 0 && (
            <div className="liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold tracking-[-0.015em] text-slate-950 dark:text-white">
                    Most viewed videos
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Top {topViewedData.length} videos ranked by public view count
                  </p>
                </div>
                {topViewedData[0] && totalViewsInPlaylist > 0 && (
                  <span className="glass-chip rounded-full px-3 py-1 font-num text-xs font-medium text-slate-700 dark:text-slate-200 tabular">
                    #1 holds {topViewedData[0].sharePct}% of views
                  </span>
                )}
              </div>

              <div className="w-full" style={{ height: `${topViewsChartHeight}px` }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topViewedData}
                    layout="vertical"
                    margin={{ top: 2, right: 52, left: 4, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id={viewTopGradId} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={secondary} stopOpacity={0.82} />
                        <stop offset="100%" stopColor={accent} stopOpacity={1} />
                      </linearGradient>
                      <linearGradient id={viewRestGradId} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={secondary} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={secondary} stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 4" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={axisTick}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactNumber(v)}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortTitle"
                      width={126}
                      tick={{ fill: labelColor, fontSize: 11, fontFamily: 'var(--font-sans)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: cursorFill, radius: 8 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload as (typeof topViewedData)[number];
                        return (
                          <GlassTooltip
                            title={`#${p.rank} · ${p.fullTitle}`}
                            rows={[
                              { label: 'Views', value: formatNumber(p.views), color: accent, emphasize: true },
                              { label: 'View share', value: `${p.sharePct}%`, color: secondary },
                              { label: 'Length', value: formatDurationCompact(p.durationSeconds) },
                            ]}
                          />
                        );
                      }}
                    />
                    <Bar dataKey="views" radius={[0, 10, 10, 0]} maxBarSize={22} animationDuration={420}>
                      {topViewedData.map((entry, idx) => (
                        <Cell
                          key={entry.fullTitle + idx}
                          fill={idx === 0 ? `url(#${viewTopGradId})` : `url(#${viewRestGradId})`}
                          fillOpacity={idx === 0 ? 1 : Math.max(0.52, 0.96 - idx * 0.06)}
                        />
                      ))}
                      <LabelList
                        dataKey="compactViews"
                        position="right"
                        offset={8}
                        style={{
                          fill: labelColor,
                          fontSize: 11,
                          fontWeight: 600,
                          fontFamily: 'var(--font-num)',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const ChartsPanel = memo(ChartsPanelInner);
