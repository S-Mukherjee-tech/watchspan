import { ArrowUpDown, ExternalLink, Search } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import type { PlaylistVideo } from '../types/playlist';
import {
  formatClock,
  formatCompactNumber,
  formatSpeedLabel,
  safeYoutubeUrl,
} from '../utils/format';
import { PlaylistImage } from './PlaylistImage';

interface VideoExplorerProps {
  videos: PlaylistVideo[];
  excludedIds: Set<string>;
  onToggleVideo: (id: string) => void;
  onIncludeAll: () => void;
  onSelectRange: (start: number, end: number) => void;
  speed: number;
  hasViewData: boolean;
}

type SortKey = 'order' | 'duration-desc' | 'duration-asc' | 'views-desc';
type LengthFilter = 'all' | 'short' | 'medium' | 'long';

const INITIAL_VISIBLE_ROWS = 60;

export const VideoExplorer = memo(function VideoExplorer({
  videos,
  excludedIds,
  onToggleVideo,
  onIncludeAll,
  onSelectRange,
  speed,
  hasViewData,
}: VideoExplorerProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('order');
  const [lengthFilter, setLengthFilter] = useState<LengthFilter>('all');
  const [rangeStart, setRangeStart] = useState('1');
  const [rangeEnd, setRangeEnd] = useState(String(videos.length));
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_ROWS);

  useEffect(() => {
    setRangeStart('1');
    setRangeEnd(String(videos.length));
    setVisibleLimit(INITIAL_VISIBLE_ROWS);
  }, [videos]);

  useEffect(() => {
    setVisibleLimit(INITIAL_VISIBLE_ROWS);
  }, [query, sortKey, lengthFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = videos.filter((v) => {
      if (q && !v.title.toLowerCase().includes(q) && !v.author.toLowerCase().includes(q)) {
        return false;
      }
      if (lengthFilter === 'short' && v.durationSeconds >= 600) return false;
      if (lengthFilter === 'medium' && (v.durationSeconds < 600 || v.durationSeconds >= 1800)) {
        return false;
      }
      if (lengthFilter === 'long' && v.durationSeconds < 1800) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortKey === 'duration-desc') return b.durationSeconds - a.durationSeconds;
      if (sortKey === 'duration-asc') return a.durationSeconds - b.durationSeconds;
      if (sortKey === 'views-desc') return (b.views ?? -1) - (a.views ?? -1);
      return a.index - b.index;
    });
  }, [videos, query, sortKey, lengthFilter]);

  const visibleVideos = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );
  const remainingCount = Math.max(0, filtered.length - visibleVideos.length);

  const applyRange = (e: React.FormEvent) => {
    e.preventDefault();
    const s = Math.max(1, Math.min(videos.length, Number(rangeStart) || 1));
    const end = Math.max(s, Math.min(videos.length, Number(rangeEnd) || videos.length));
    setRangeStart(String(s));
    setRangeEnd(String(end));
    onSelectRange(s, end);
  };

  return (
    <section className="liquid-panel rounded-[30px] p-5 sm:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-slate-900 dark:text-white">
            Videos in playlist
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 tabular">
            {videos.length - excludedIds.size} of {videos.length} included in totals
            {excludedIds.size > 0 && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={() => {
                    onIncludeAll();
                    setRangeStart('1');
                    setRangeEnd(String(videos.length));
                  }}
                  className="font-medium accent-text hover:underline"
                >
                  Include all
                </button>
              </>
            )}
          </p>
        </div>

        {/* Range slice quick control */}
        <form onSubmit={applyRange} className="no-print flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Videos:</span>
          <input
            type="number"
            min={1}
            max={videos.length}
            value={rangeStart}
            onChange={(e) => setRangeStart(e.target.value)}
            aria-label="Start video number"
            className="w-16 rounded-full border border-slate-900/10 bg-white/75 px-3 py-1.5 text-center font-num text-xs text-slate-900 tabular dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-100"
          />
          <span className="text-slate-400">to</span>
          <input
            type="number"
            min={1}
            max={videos.length}
            value={rangeEnd}
            onChange={(e) => setRangeEnd(e.target.value)}
            aria-label="End video number"
            className="w-16 rounded-full border border-slate-900/10 bg-white/75 px-3 py-1.5 text-center font-num text-xs text-slate-900 tabular dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-100"
          />
          <button
            type="submit"
            className="glass-chip rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Apply range
          </button>
        </form>
      </div>

      {/* Filter & search toolbar */}
      <div className="no-print mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title or channel…"
            className="w-full rounded-full border border-slate-900/10 bg-white/75 py-2.5 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 dark:border-white/10 dark:bg-slate-900/50 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full bg-slate-900/[0.055] p-1 dark:bg-white/[0.07]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'short', label: '<10m' },
                { id: 'medium', label: '10–30m' },
                { id: 'long', label: '30m+' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLengthFilter(opt.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                  lengthFilter === opt.id
                    ? 'liquid-lens text-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Sort videos"
              className="rounded-full border border-slate-900/10 bg-white/75 py-2 pl-9 pr-7 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-slate-900/55 dark:text-slate-200"
            >
              <option value="order">Playlist order</option>
              <option value="duration-desc">Longest first</option>
              <option value="duration-asc">Shortest first</option>
              {hasViewData && <option value="views-desc">Most viewed</option>}
            </select>
          </div>
        </div>
      </div>

      {/* Clean spacious table */}
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-900/[0.08] text-xs font-medium text-slate-500 dark:border-white/[0.09] dark:text-slate-400">
              <th className="no-print w-10 pb-3 pl-2 pr-2">
                <span className="sr-only">Include</span>
              </th>
              <th className="w-12 pb-3 pr-2">#</th>
              <th className="pb-3 pr-4">Video</th>
              <th className="pb-3 pr-4 text-right whitespace-nowrap">Length (1×)</th>
              <th className="pb-3 pr-4 text-right whitespace-nowrap">
                At {formatSpeedLabel(speed)}
              </th>
              {hasViewData && (
                <th className="pb-3 pr-4 text-right whitespace-nowrap">Views</th>
              )}
              <th className="no-print w-12 pb-3 pr-2 text-right">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06]">
            {visibleVideos.map((video) => {
              const excluded = excludedIds.has(video.id);
              const safeUrl = safeYoutubeUrl(video.url);
              return (
                <tr
                  key={video.id + '-' + video.index}
                  className={`group transition-colors hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.045] ${
                    excluded ? 'opacity-40' : ''
                  }`}
                >
                  <td className="no-print py-3.5 pl-2 pr-2">
                    <input
                      type="checkbox"
                      checked={!excluded}
                      onChange={() => onToggleVideo(video.id)}
                      aria-label={`Include ${video.title}`}
                      className="h-4 w-4 cursor-pointer rounded accent-[var(--accent)]"
                    />
                  </td>
                  <td className="py-3.5 pr-2 font-num text-xs text-slate-400 tabular">
                    {video.index}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-3.5">
                      <PlaylistImage
                        src={video.thumbnail}
                        alt={video.title}
                        className="h-12 w-[84px] shrink-0 rounded-xl shadow-sm"
                      />
                      <div className="min-w-0">
                        <p className="line-clamp-1 font-medium text-slate-900 dark:text-slate-100">
                          {video.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {video.author}
                          {video.publishedText ? ` · ${video.publishedText}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 text-right font-num text-xs font-medium text-slate-800 dark:text-slate-200 tabular whitespace-nowrap">
                    {formatClock(video.durationSeconds)}
                  </td>
                  <td className="py-3.5 pr-4 text-right font-num text-xs font-semibold accent-text tabular whitespace-nowrap">
                    {formatClock(Math.round(video.durationSeconds / speed))}
                  </td>
                  {hasViewData && (
                    <td className="py-3.5 pr-4 text-right font-num text-xs text-slate-600 dark:text-slate-400 tabular whitespace-nowrap">
                      {formatCompactNumber(video.views)}
                    </td>
                  )}
                  <td className="no-print py-3.5 pr-2 text-right">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${video.title} on YouTube`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-900 dark:hover:bg-white/[0.12] dark:hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={hasViewData ? 7 : 6}
                  className="py-14 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  No videos match your search or length filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {remainingCount > 0 && (
        <div className="no-print mt-5 flex flex-wrap items-center justify-center gap-2.5 border-t border-slate-900/[0.06] pt-5 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + INITIAL_VISIBLE_ROWS)}
            className="glass-chip rounded-full px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            Show {Math.min(INITIAL_VISIBLE_ROWS, remainingCount)} more
          </button>
          <button
            type="button"
            onClick={() => setVisibleLimit(filtered.length)}
            className="rounded-full px-3.5 py-2 text-xs font-medium accent-text hover:underline"
          >
            Show all {filtered.length} videos
          </button>
        </div>
      )}
    </section>
  );
});
