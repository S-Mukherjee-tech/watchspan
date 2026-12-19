import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PlaylistVideo } from '../types/playlist';
import { formatCompactNumber, formatDurationCompact, formatSpeedLabel } from '../utils/format';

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

export function ChartsPanel({
  videos,
  totalDurationSeconds,
  speed,
  accent,
  secondary,
  isDark,
  showAll = true,
}: ChartsPanelProps) {
  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)';
  const tooltipStyle = {
    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)',
    border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(15,23,42,0.08)',
    borderRadius: '14px',
    backdropFilter: 'blur(16px)',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
    boxShadow: '0 14px 30px -10px rgba(0,0,0,0.28)',
  };

  // Speed curve data (0.5x to 3.0x in 0.25x steps)
  const speedCurveData = useMemo(() => {
    const points = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3];
    return points.map((s) => {
      const secs = totalDurationSeconds / s;
      return {
        speed: s,
        label: `${s}×`,
        hours: Number((secs / 3600).toFixed(2)),
        seconds: secs,
        savedSeconds: Math.max(0, totalDurationSeconds - secs),
      };
    });
  }, [totalDurationSeconds]);

  // Duration histogram buckets
  const distributionData = useMemo(() => {
    return BUCKETS.map((b) => {
      const matching = videos.filter(
        (v) => v.durationSeconds >= b.min && v.durationSeconds < b.max
      );
      return {
        bucket: b.label,
        count: matching.length,
        totalSeconds: matching.reduce((s, v) => s + v.durationSeconds, 0),
      };
    });
  }, [videos]);

  // Cumulative watch time progression across videos (sampled cleanly for large playlists)
  const cumulativeData = useMemo(() => {
    if (videos.length === 0) return [];
    let running = 0;
    const raw = videos.map((v, idx) => {
      running += v.durationSeconds;
      return {
        pos: idx + 1,
        label: `#${v.index}`,
        title: v.title,
        normalHours: Number((running / 3600).toFixed(2)),
        speedHours: Number((running / speed / 3600).toFixed(2)),
        normalSeconds: running,
        speedSeconds: running / speed,
      };
    });
    if (raw.length <= 60) return raw;
    const step = Math.ceil(raw.length / 60);
    return raw.filter((_, idx) => idx === 0 || idx === raw.length - 1 || idx % step === 0);
  }, [videos, speed]);

  // Top 8 most viewed videos
  const topViewedData = useMemo(() => {
    return [...videos]
      .filter((v): v is PlaylistVideo & { views: number } => typeof v.views === 'number')
      .sort((a, b) => b.views - a.views)
      .slice(0, 8)
      .map((v) => ({
        shortTitle: v.title.length > 28 ? `${v.title.slice(0, 27)}…` : v.title,
        fullTitle: v.title,
        views: v.views,
        durationSeconds: v.durationSeconds,
      }));
  }, [videos]);

  // Find closest tick label for reference line
  const nearestSpeedLabel = useMemo(() => {
    const snapped = Math.round(speed * 4) / 4;
    const clamped = Math.min(3, Math.max(0.5, snapped));
    return `${clamped}×`;
  }, [speed]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Playback time vs speed */}
      <div className="liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7">
        <div className="mb-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Watch time by playback speed
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Total hours from 0.5× to 3× · Marker near {formatSpeedLabel(speed)}
          </p>
        </div>
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={speedCurveData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="speedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={accent} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={accent} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val) => `${val}h`}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_value, _name, item) => {
                  const p = item.payload as { seconds: number; savedSeconds: number };
                  return [
                    `${formatDurationCompact(p.seconds)}${
                      p.savedSeconds > 0 ? ` (saves ${formatDurationCompact(p.savedSeconds)})` : ''
                    }`,
                    'Duration',
                  ];
                }}
              />
              <ReferenceLine
                x={nearestSpeedLabel}
                stroke={secondary}
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Area
                type="monotone"
                dataKey="hours"
                stroke={accent}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#speedAreaGrad)"
                activeDot={{ r: 5, fill: accent, stroke: '#fff', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Duration distribution */}
      <div className="liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7">
        <div className="mb-5">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Video length distribution
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Count of videos grouped by duration bracket
          </p>
        </div>
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={distributionData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="bucket"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                contentStyle={tooltipStyle}
                formatter={(value, _name, item) => {
                  const p = item.payload as { totalSeconds: number };
                  return [
                    `${value} ${Number(value) === 1 ? 'video' : 'videos'} · ${formatDurationCompact(
                      p.totalSeconds
                    )}`,
                    'Bracket',
                  ];
                }}
              />
              <Bar dataKey="count" radius={[10, 10, 4, 4]} maxBarSize={48}>
                {distributionData.map((entry, idx) => (
                  <Cell
                    key={entry.bucket}
                    fill={idx % 2 === 0 ? accent : secondary}
                    fillOpacity={entry.count > 0 ? 0.9 : 0.2}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {showAll && (
        <>
          {/* 3. Cumulative watch time curve */}
          <div className={`liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7 ${topViewedData.length === 0 ? 'lg:col-span-2' : ''}`}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Cumulative watch time
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Running total across playlist order: 1× vs {formatSpeedLabel(speed)}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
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
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={cumulativeData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) => `${val}h`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(_label, payload) => {
                      const first = payload?.[0]?.payload as { pos?: number; title?: string } | undefined;
                      if (!first) return '';
                      return `Video #${first.pos}: ${first.title?.slice(0, 42) ?? ''}`;
                    }}
                    formatter={(value, name) => [
                      `${value} hrs`,
                      name === 'normalHours' ? '1× speed' : `${formatSpeedLabel(speed)} speed`,
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="normalHours"
                    stroke={isDark ? '#64748b' : '#94a3b8'}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="speedHours"
                    stroke={accent}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4, fill: accent }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Top videos by view count */}
          {topViewedData.length > 0 && (
            <div className="liquid-panel min-w-0 overflow-hidden rounded-[30px] p-6 sm:p-7">
              <div className="mb-5">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Most viewed videos
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Top {topViewedData.length} videos ranked by public view count
                </p>
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topViewedData}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 6, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactNumber(v)}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortTitle"
                      width={132}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                      contentStyle={tooltipStyle}
                      labelFormatter={(_label, payload) => {
                        const first = payload?.[0]?.payload as { fullTitle?: string } | undefined;
                        return first?.fullTitle ?? '';
                      }}
                      formatter={(val) => [`${Number(val).toLocaleString()} views`, 'Views']}
                    />
                    <Bar dataKey="views" radius={[0, 8, 8, 0]} maxBarSize={22}>
                      {topViewedData.map((entry, idx) => (
                        <Cell
                          key={entry.fullTitle + idx}
                          fill={idx === 0 ? accent : secondary}
                          fillOpacity={Math.max(0.45, 0.96 - idx * 0.07)}
                        />
                      ))}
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
