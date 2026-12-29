import type { PlaylistAnalysis, PlaylistVideo } from '../types/playlist';

export interface DurationParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function splitDuration(totalSeconds: number): DurationParts {
  const safe = Math.max(0, Math.round(totalSeconds));
  const days = Math.floor(safe / 86400);
  const remAfterDays = safe % 86400;
  const hours = Math.floor(remAfterDays / 3600);
  const remAfterHours = remAfterDays % 3600;
  const minutes = Math.floor(remAfterHours / 60);
  const seconds = remAfterHours % 60;
  return { days, hours, minutes, seconds };
}

export function formatDurationCompact(totalSeconds: number): string {
  const { days, hours, minutes, seconds } = splitDuration(totalSeconds);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(' ');
}

export function formatDurationVerbose(totalSeconds: number): string {
  const { days, hours, minutes, seconds } = splitDuration(totalSeconds);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hr' : 'hrs'}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? 'min' : 'mins'}`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} ${seconds === 1 ? 'sec' : 'secs'}`);
  return parts.join(', ');
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatSpeedLabel(speed: number): string {
  const rounded = Math.round(speed * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}×` : `${rounded.toFixed(2).replace(/0$/, '')}×`;
}

export function formatCompactNumber(num: number | null): string {
  if (num === null || !Number.isFinite(num)) return '—';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString();
}

export function formatNumber(num: number | null): string {
  if (num === null || !Number.isFinite(num)) return '—';
  return Math.round(num).toLocaleString();
}

export function formatHoursDecimal(seconds: number): string {
  const hours = seconds / 3600;
  if (hours >= 10) return `${hours.toFixed(1)} hrs`;
  if (hours >= 1) return `${hours.toFixed(2)} hrs`;
  return `${(seconds / 60).toFixed(1)} mins`;
}

export function safeYoutubeUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    if (
      host === 'www.youtube.com' ||
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtu.be'
    ) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function computeDerivedStats(videos: PlaylistVideo[]) {
  const totalVideos = videos.length;
  const totalDurationSeconds = videos.reduce((sum, v) => sum + v.durationSeconds, 0);
  const avgDurationSeconds = totalVideos > 0 ? Math.round(totalDurationSeconds / totalVideos) : 0;

  const sortedDurations = videos.map((v) => v.durationSeconds).sort((a, b) => a - b);
  let medianDurationSeconds = 0;
  if (sortedDurations.length > 0) {
    const mid = Math.floor(sortedDurations.length / 2);
    medianDurationSeconds =
      sortedDurations.length % 2 === 1
        ? sortedDurations[mid]
        : Math.round((sortedDurations[mid - 1] + sortedDurations[mid]) / 2);
  }

  let mostPopularVideo: PlaylistVideo | null = null;
  let totalViews = 0;
  let hasViewData = false;
  for (const v of videos) {
    if (typeof v.views === 'number' && Number.isFinite(v.views)) {
      hasViewData = true;
      totalViews += v.views;
      if (!mostPopularVideo || v.views > (mostPopularVideo.views ?? -1)) {
        mostPopularVideo = v;
      }
    }
  }

  const withDuration = videos.filter((v) => v.durationSeconds > 0);
  const longestVideo =
    withDuration.length > 0
      ? withDuration.reduce((max, v) => (v.durationSeconds > max.durationSeconds ? v : max))
      : null;
  const shortestVideo =
    withDuration.length > 0
      ? withDuration.reduce((min, v) => (v.durationSeconds < min.durationSeconds ? v : min))
      : null;

  return {
    totalVideos,
    totalDurationSeconds,
    avgDurationSeconds,
    medianDurationSeconds,
    totalViews,
    hasViewData,
    mostPopularVideo,
    longestVideo,
    shortestVideo,
  };
}

// Neutralize spreadsheet formula injection when exporting CSV
function escapeCsvCell(value: string | number | null): string {
  const str = value === null ? '' : String(value);
  const trimmedStart = str.trimStart();
  const safe =
    trimmedStart.startsWith('=') ||
    trimmedStart.startsWith('+') ||
    trimmedStart.startsWith('-') ||
    trimmedStart.startsWith('@') ||
    str.startsWith('\t') ||
    str.startsWith('\r')
      ? `'${str}`
      : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'youtube-playlist'
  );
}

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildCsvReport(
  analysis: PlaylistAnalysis,
  selectedVideos: PlaylistVideo[],
  customSpeed: number
): string {
  const header = [
    'Position',
    'Title',
    'Channel',
    'Duration (Clock)',
    'Duration (Seconds)',
    `At ${formatSpeedLabel(customSpeed)} (Clock)`,
    'Views',
    'URL',
  ];
  const rows = selectedVideos.map((v) => [
    v.index,
    v.title,
    v.author,
    formatClock(v.durationSeconds),
    v.durationSeconds,
    formatClock(Math.round(v.durationSeconds / customSpeed)),
    v.views ?? '',
    v.url,
  ]);
  const summaryRows = [
    [],
    ['Playlist', analysis.title],
    ['Channel', analysis.channelTitle],
    ['Selected Videos', selectedVideos.length],
    ['Total Duration (1x)', formatDurationVerbose(selectedVideos.reduce((s, v) => s + v.durationSeconds, 0))],
    [
      `Total Duration (${formatSpeedLabel(customSpeed)})`,
      formatDurationVerbose(selectedVideos.reduce((s, v) => s + v.durationSeconds, 0) / customSpeed),
    ],
  ];
  return [header, ...rows, ...summaryRows]
    .map((row) => row.map((cell) => escapeCsvCell(cell as string | number | null)).join(','))
    .join('\r\n');
}

function escapeMarkdownLabel(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

export function buildMarkdownReport(
  analysis: PlaylistAnalysis,
  selectedVideos: PlaylistVideo[],
  customSpeed: number
): string {
  const stats = computeDerivedStats(selectedVideos);
  const speeds = [1, 1.25, 1.5, 1.75, 2, customSpeed]
    .filter((v, i, arr) => arr.findIndex((x) => Math.abs(x - v) < 0.01) === i)
    .sort((a, b) => a - b);

  const safePlaylistUrl = safeYoutubeUrl(analysis.playlistUrl);
  const playlistLink = safePlaylistUrl ? ` · [Open Playlist](${safePlaylistUrl})` : '';

  const lines: string[] = [
    `# ${escapeMarkdownLabel(analysis.title)}`,
    `By **${escapeMarkdownLabel(analysis.channelTitle)}**${playlistLink}`,
    '',
    '## Summary',
    `- **Videos Included:** ${stats.totalVideos}`,
    `- **Total Duration (1×):** ${formatDurationVerbose(stats.totalDurationSeconds)}`,
    `- **Average Video Length:** ${formatDurationCompact(stats.avgDurationSeconds)}`,
    `- **Median Video Length:** ${formatDurationCompact(stats.medianDurationSeconds)}`,
  ];

  if (stats.mostPopularVideo) {
    const popularTitle = escapeMarkdownLabel(stats.mostPopularVideo.title);
    const popularUrl = safeYoutubeUrl(stats.mostPopularVideo.url);
    const popularRef = popularUrl ? `[${popularTitle}](${popularUrl})` : popularTitle;
    lines.push(
      `- **Most Popular Video:** ${popularRef} (${formatCompactNumber(stats.mostPopularVideo.views)} views)`
    );
  }

  lines.push(
    '',
    '## Completion Time by Playback Speed',
    '| Speed | Watch Time | Time Saved |',
    '| :--- | :--- | :--- |'
  );

  for (const s of speeds) {
    const adjusted = stats.totalDurationSeconds / s;
    const saved = stats.totalDurationSeconds - adjusted;
    lines.push(
      `| ${formatSpeedLabel(s)} | ${formatDurationCompact(adjusted)} | ${saved > 0 ? formatDurationCompact(saved) : '—'} |`
    );
  }

  lines.push('', '## Videos', '| # | Title | Duration | Views |', '| :--- | :--- | :--- | :--- |');
  for (const v of selectedVideos.slice(0, 100)) {
    const cleanTitle = escapeMarkdownLabel(v.title);
    const safeVideoUrl = safeYoutubeUrl(v.url);
    const titleCell = safeVideoUrl ? `[${cleanTitle}](${safeVideoUrl})` : cleanTitle;
    lines.push(
      `| ${v.index} | ${titleCell} | ${formatClock(v.durationSeconds)} | ${formatCompactNumber(v.views)} |`
    );
  }
  if (selectedVideos.length > 100) {
    lines.push(`\n*Showing first 100 of ${selectedVideos.length} videos.*`);
  }

  return lines.join('\n');
}

export function buildPlainTextSummary(
  analysis: PlaylistAnalysis,
  selectedVideos: PlaylistVideo[],
  customSpeed: number
): string {
  const stats = computeDerivedStats(selectedVideos);
  const lines = [
    `${analysis.title} — ${analysis.channelTitle}`,
    `Videos: ${stats.totalVideos}`,
    `Total Duration (1x): ${formatDurationCompact(stats.totalDurationSeconds)}`,
    `Average per Video: ${formatDurationCompact(stats.avgDurationSeconds)}`,
    stats.mostPopularVideo
      ? `Most Popular: ${stats.mostPopularVideo.title} (${formatCompactNumber(stats.mostPopularVideo.views)} views)`
      : null,
    '',
    'Playback Speed Breakdown:',
    `  1.00x: ${formatDurationCompact(stats.totalDurationSeconds)}`,
    `  1.50x: ${formatDurationCompact(stats.totalDurationSeconds / 1.5)}`,
    `  1.75x: ${formatDurationCompact(stats.totalDurationSeconds / 1.75)}`,
    `  2.00x: ${formatDurationCompact(stats.totalDurationSeconds / 2)}`,
    `  ${formatSpeedLabel(customSpeed)}: ${formatDurationCompact(stats.totalDurationSeconds / customSpeed)}`,
  ].filter((l): l is string => l !== null);
  return lines.join('\n');
}

export function buildJsonReport(
  analysis: PlaylistAnalysis,
  selectedVideos: PlaylistVideo[],
  customSpeed: number
): string {
  const stats = computeDerivedStats(selectedVideos);
  const speedBreakdown = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, customSpeed]
    .filter((v, i, arr) => arr.findIndex((x) => Math.abs(x - v) < 0.01) === i)
    .sort((a, b) => a - b)
    .map((speed) => ({
      speed: Number(speed.toFixed(2)),
      durationSeconds: Math.round(stats.totalDurationSeconds / speed),
      formatted: formatDurationCompact(stats.totalDurationSeconds / speed),
      savedSeconds: Math.max(0, Math.round(stats.totalDurationSeconds - stats.totalDurationSeconds / speed)),
    }));

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      playlist: {
        id: analysis.playlistId,
        title: analysis.title,
        channel: analysis.channelTitle,
        url: analysis.playlistUrl,
      },
      summary: {
        selectedVideoCount: stats.totalVideos,
        totalDurationSeconds: stats.totalDurationSeconds,
        totalDurationFormatted: formatDurationVerbose(stats.totalDurationSeconds),
        averageDurationSeconds: stats.avgDurationSeconds,
        medianDurationSeconds: stats.medianDurationSeconds,
        totalViews: stats.hasViewData ? stats.totalViews : null,
        mostPopularVideo: stats.mostPopularVideo,
      },
      speedBreakdown,
      videos: selectedVideos,
    },
    null,
    2
  );
}
