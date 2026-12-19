import { ArrowUpRight, Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types/playlist';
import { formatDurationCompact } from '../utils/format';
import { PlaylistImage } from './PlaylistImage';

interface HistoryPanelProps {
  history: HistoryEntry[];
  onLoad: (entry: HistoryEntry) => void;
  onRemove: (playlistId: string) => void;
  onClearAll: () => void;
}

export function HistoryPanel({ history, onLoad, onRemove, onClearAll }: HistoryPanelProps) {
  if (history.length === 0) {
    return (
      <section className="liquid-panel rounded-[30px] px-6 py-20 text-center">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-slate-900 dark:text-white">
          No saved playlists yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Every playlist you analyze is kept privately in your browser so you can jump back to it instantly.
        </p>
      </section>
    );
  }

  return (
    <section className="liquid-panel rounded-[30px] p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-slate-900 dark:text-white">
            Recent playlists
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Stored locally in this browser · {history.length} saved
          </p>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="glass-chip inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear history
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {history.map((entry) => {
          const dateLabel = new Date(entry.analyzedAt).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <div
              key={entry.playlistId}
              className="liquid-interactive glass-chip group flex items-center gap-4 rounded-[22px] p-3.5"
            >
              <button
                type="button"
                onClick={() => onLoad(entry)}
                className="flex min-w-0 flex-1 items-center gap-3.5 text-left sm:gap-4"
              >
                <PlaylistImage
                  src={entry.thumbnail}
                  alt={entry.title}
                  className="h-14 w-24 shrink-0 rounded-xl shadow-sm sm:h-16 sm:w-28"
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {entry.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {entry.channelTitle}
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-num text-xs text-slate-600 dark:text-slate-300 tabular">
                    <span>{entry.totalVideos} videos</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDurationCompact(entry.totalDurationSeconds)}</span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="text-slate-400 dark:text-slate-500">{dateLabel}</span>
                  </p>
                </div>
                <ArrowUpRight className="hidden h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900 sm:block dark:group-hover:text-white" />
              </button>
              <button
                type="button"
                onClick={() => onRemove(entry.playlistId)}
                aria-label={`Remove ${entry.title} from history`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
