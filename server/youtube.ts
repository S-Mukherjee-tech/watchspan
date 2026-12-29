const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
]);

const ALLOWED_UPSTREAM_HOSTS = new Set([
  'www.youtube.com',
  'youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'www.googleapis.com',
]);

const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

const MAX_VIDEOS = 500;
const MAX_HTML_BYTES = 10 * 1024 * 1024;
const MAX_JSON_BYTES = 4 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 12_000;
const VIEW_ENRICH_CONCURRENCY = 6;
const VIEW_ENRICH_LIMIT = 40;
const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 40;

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface ServerPlaylistVideo {
  id: string;
  index: number;
  title: string;
  author: string;
  durationSeconds: number;
  views: number | null;
  thumbnail: string | null;
  publishedText: string | null;
  url: string;
}

export interface ServerPlaylistAnalysis {
  playlistId: string;
  playlistUrl: string;
  title: string;
  channelTitle: string;
  thumbnail: string | null;
  totalVideos: number;
  listedCount: number;
  unavailableCount: number;
  truncated: boolean;
  totalDurationSeconds: number;
  avgDurationSeconds: number;
  medianDurationSeconds: number;
  totalViews: number;
  hasViewData: boolean;
  mostPopularVideo: ServerPlaylistVideo | null;
  longestVideo: ServerPlaylistVideo | null;
  shortestVideo: ServerPlaylistVideo | null;
  videos: ServerPlaylistVideo[];
  dataSource: 'youtube-api' | 'youtube-public';
  fetchedAt: string;
}

class UserInputError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export { UserInputError };

interface CacheRecord {
  expiresAt: number;
  data: ServerPlaylistAnalysis;
}

const analysisCache = new Map<string, CacheRecord>();

function getCached(playlistId: string): ServerPlaylistAnalysis | null {
  const entry = analysisCache.get(playlistId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    analysisCache.delete(playlistId);
    return null;
  }
  return entry.data;
}

function setCached(playlistId: string, data: ServerPlaylistAnalysis): void {
  if (analysisCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = analysisCache.keys().next().value;
    if (oldestKey) analysisCache.delete(oldestKey);
  }
  analysisCache.set(playlistId, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data,
  });
}

export function extractPlaylistId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new UserInputError('Please enter a YouTube playlist URL or playlist ID.');
  }
  if (trimmed.length > 500) {
    throw new UserInputError('The URL provided is too long.');
  }

  // Allow direct playlist ID entry (e.g., PL..., UU..., OLAK5uy_...)
  if (!trimmed.includes('/') && !trimmed.includes(':') && !trimmed.includes('?')) {
    if (PLAYLIST_ID_RE.test(trimmed)) {
      return trimmed;
    }
    throw new UserInputError('That does not look like a valid YouTube playlist ID.');
  }

  let parsed: URL;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(candidate);
  } catch {
    throw new UserInputError('Please provide a valid URL starting with https://www.youtube.com/...');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new UserInputError('Only http and https YouTube URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new UserInputError('URLs with embedded credentials are not allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    throw new UserInputError('Please enter a URL hosted on youtube.com, music.youtube.com, or youtu.be.');
  }

  const listParam = parsed.searchParams.get('list');
  if (!listParam || !PLAYLIST_ID_RE.test(listParam)) {
    throw new UserInputError(
      'No valid playlist ID was found in that link. Make sure the URL contains ?list=...'
    );
  }

  return listParam;
}

function sanitizeThumbnailUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  try {
    const u = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    if (u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    const h = u.hostname.toLowerCase();
    if (
      h.endsWith('.ytimg.com') ||
      h === 'ytimg.com' ||
      h.endsWith('.googleusercontent.com') ||
      h.endsWith('.ggpht.com')
    ) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function pickBestThumbnail(thumbnails: unknown): string | null {
  if (!Array.isArray(thumbnails) || thumbnails.length === 0) return null;
  let best: { url: string; width: number } | null = null;
  for (const item of thumbnails) {
    if (!item || typeof item !== 'object') continue;
    const url = sanitizeThumbnailUrl((item as { url?: unknown }).url);
    const width = Number((item as { width?: unknown }).width || 0);
    if (url && (!best || width >= best.width)) {
      best = { url, width };
    }
  }
  return best?.url ?? null;
}

function readText(node: unknown): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node !== 'object') return '';
  const obj = node as { simpleText?: unknown; runs?: Array<{ text?: unknown }> };
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

function parseIsoDuration(iso: string): number {
  const match = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
  if (!match) return 0;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

function parseClockDuration(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  const parts = clean.split(':').map((p) => Number(p.replace(/[^\d]/g, '')));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return 0;
}

function parseViewCountText(text: string): number | null {
  if (!text) return null;
  const lower = text.toLowerCase().replace(/,/g, '').trim();
  if (lower.includes('no view')) return 0;

  // Exact digits e.g. "123456 views"
  const exactMatch = /^(\d{1,15})\s*view/.exec(lower);
  if (exactMatch) {
    return Number(exactMatch[1]);
  }

  // Spelled out e.g. "13 million views", "45 thousand views", "1.2 billion views"
  const wordMatch = /([\d.]+)\s*(thousand|million|billion)\s*view/.exec(lower);
  if (wordMatch) {
    const num = Number(wordMatch[1]);
    if (Number.isFinite(num)) {
      if (wordMatch[2] === 'thousand') return Math.round(num * 1_000);
      if (wordMatch[2] === 'million') return Math.round(num * 1_000_000);
      if (wordMatch[2] === 'billion') return Math.round(num * 1_000_000_000);
    }
  }

  // Compact e.g. "1.2M views", "45K views", "3.1B views", or bare "13M" / "450K" / "980"
  const compactMatch = /^([\d.]+)\s*([kmb])?(?:\s*view.*)?$/.exec(lower);
  if (!compactMatch) return null;
  const num = Number(compactMatch[1]);
  if (!Number.isFinite(num)) return null;
  const suffix = compactMatch[2];
  if (suffix === 'k') return Math.round(num * 1_000);
  if (suffix === 'm') return Math.round(num * 1_000_000);
  if (suffix === 'b') return Math.round(num * 1_000_000_000);
  return Math.round(num);
}

function parseLooseCount(text: string): number {
  const digits = text.replace(/[^\d]/g, '');
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

async function fetchTextWithLimit(
  url: string,
  options: RequestInit,
  maxBytes: number
): Promise<string> {
  let initialParsed: URL;
  try {
    initialParsed = new URL(url);
  } catch {
    throw new Error('Blocked invalid upstream URL.');
  }
  if (
    initialParsed.protocol !== 'https:' ||
    initialParsed.username ||
    initialParsed.password ||
    !ALLOWED_UPSTREAM_HOSTS.has(initialParsed.hostname.toLowerCase())
  ) {
    throw new Error('Blocked disallowed upstream host.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal, redirect: 'follow' });
    if (res.url) {
      let finalParsed: URL;
      try {
        finalParsed = new URL(res.url);
      } catch {
        throw new Error('Blocked invalid upstream redirect URL.');
      }
      if (
        finalParsed.protocol !== 'https:' ||
        finalParsed.username ||
        finalParsed.password ||
        !ALLOWED_UPSTREAM_HOSTS.has(finalParsed.hostname.toLowerCase())
      ) {
        throw new Error('Blocked redirect to disallowed upstream host.');
      }
    }
    if (!res.ok) {
      throw new Error(`Upstream request failed with status ${res.status}`);
    }
    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > maxBytes) {
      throw new Error('Upstream response exceeded maximum allowed size.');
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      if (text.length > maxBytes) {
        throw new Error('Upstream response exceeded maximum allowed size.');
      }
      return text;
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new Error('Upstream response exceeded maximum allowed size.');
        }
        chunks.push(value);
      }
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder('utf-8').decode(merged);
  } finally {
    clearTimeout(timer);
  }
}

function extractBalancedJson(source: string, marker: string): unknown | null {
  const idx = source.indexOf(marker);
  if (idx === -1) return null;
  const start = source.indexOf('{', idx + marker.length);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(source.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function extractInnerTubeKey(html: string): string | null {
  const match = /"INNERTUBE_API_KEY":"([A-Za-z0-9_-]{20,60})"/.exec(html);
  return match ? match[1] : null;
}

function extractInnerTubeVersion(html: string): string {
  const match = /"INNERTUBE_CLIENT_VERSION":"([0-9.]+)"/.exec(html);
  return match ? match[1] : '2.20250101.00.00';
}

function findObjectByKey(root: unknown, targetKey: string, maxDepth = 18): unknown {
  if (!root || typeof root !== 'object' || maxDepth < 0) return null;
  if (Array.isArray(root)) {
    for (const item of root) {
      const found = findObjectByKey(item, targetKey, maxDepth - 1);
      if (found) return found;
    }
    return null;
  }
  const record = root as Record<string, unknown>;
  if (targetKey in record && record[targetKey] && typeof record[targetKey] === 'object') {
    return record[targetKey];
  }
  for (const val of Object.values(record)) {
    if (val && typeof val === 'object') {
      const found = findObjectByKey(val, targetKey, maxDepth - 1);
      if (found) return found;
    }
  }
  return null;
}

function parsePlaylistItems(items: unknown[], startIndex: number): {
  videos: ServerPlaylistVideo[];
  continuationToken: string | null;
  unavailableCount: number;
} {
  const videos: ServerPlaylistVideo[] = [];
  let continuationToken: string | null = null;
  let unavailableCount = 0;

  for (const entry of items) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;

    if (obj.continuationItemRenderer && typeof obj.continuationItemRenderer === 'object') {
      const cont = obj.continuationItemRenderer as Record<string, unknown>;
      const ep = (cont.continuationEndpoint as Record<string, unknown> | undefined)
        ?.continuationCommand as Record<string, unknown> | undefined;
      if (typeof ep?.token === 'string') {
        continuationToken = ep.token;
      }
      continue;
    }

    // Modern YouTube playlist layout (lockupViewModel)
    if (obj.lockupViewModel && typeof obj.lockupViewModel === 'object') {
      const lvm = obj.lockupViewModel as Record<string, unknown>;
      const rawId = lvm.contentId;
      if (typeof rawId !== 'string' || !VIDEO_ID_RE.test(rawId)) {
        unavailableCount++;
        continue;
      }

      const contentImage = lvm.contentImage as
        | {
            thumbnailViewModel?: {
              image?: { sources?: Array<{ url?: string; width?: number }> };
              overlays?: Array<{
                thumbnailBottomOverlayViewModel?: {
                  badges?: Array<{
                    thumbnailBadgeViewModel?: {
                      text?: string;
                    };
                  }>;
                };
              }>;
            };
          }
        | undefined;

      const tvm = contentImage?.thumbnailViewModel;
      let durationSeconds = 0;
      if (Array.isArray(tvm?.overlays)) {
        for (const ov of tvm.overlays) {
          const badges = ov?.thumbnailBottomOverlayViewModel?.badges;
          if (!Array.isArray(badges)) continue;
          for (const b of badges) {
            const text = b?.thumbnailBadgeViewModel?.text;
            if (typeof text === 'string' && /\d+:\d+/.test(text)) {
              durationSeconds = parseClockDuration(text);
              break;
            }
          }
          if (durationSeconds > 0) break;
        }
      }

      const metaWrapper = (lvm.metadata as Record<string, unknown> | undefined)
        ?.lockupMetadataViewModel as Record<string, unknown> | undefined;
      const titleObj = metaWrapper?.title as { content?: string } | undefined;
      const title = typeof titleObj?.content === 'string' ? titleObj.content.trim() : '';

      const isPrivateOrDeleted =
        !title ||
        title === '[Private video]' ||
        title === '[Deleted video]';
      if (isPrivateOrDeleted && durationSeconds === 0) {
        unavailableCount++;
        continue;
      }

      let author = '';
      const imageObj = metaWrapper?.image as
        | { decoratedAvatarViewModel?: { a11yLabel?: string } }
        | undefined;
      const a11y = imageObj?.decoratedAvatarViewModel?.a11yLabel;
      if (typeof a11y === 'string' && a11y.trim()) {
        author = a11y.replace(/^go to channel\s+/i, '').trim();
      }

      let views: number | null = null;
      let publishedText: string | null = null;
      const rows = (
        metaWrapper?.metadata as
          | {
              contentMetadataViewModel?: {
                metadataRows?: Array<{
                  metadataParts?: Array<{
                    text?: { content?: string };
                    accessibilityLabel?: string;
                    leadingIcon?: { name?: string };
                  }>;
                }>;
              };
            }
          | undefined
      )?.contentMetadataViewModel?.metadataRows;

      if (Array.isArray(rows)) {
        for (const row of rows) {
          for (const part of row.metadataParts || []) {
            const txt = typeof part?.text?.content === 'string' ? part.text.content.trim() : '';
            const label =
              typeof part?.accessibilityLabel === 'string' ? part.accessibilityLabel.trim() : '';
            if (views === null && (/view/i.test(label) || /view/i.test(txt))) {
              views = parseViewCountText(label) ?? parseViewCountText(txt);
            } else if (
              views === null &&
              part?.leadingIcon?.name === 'PLAY_ARROW_OUTLINED' &&
              txt
            ) {
              views = parseViewCountText(txt);
            } else if (
              !publishedText &&
              (/ago|streamed|premiered/i.test(label) || /ago|streamed|premiered/i.test(txt))
            ) {
              publishedText = txt || label;
            } else if (!author && txt && !/\d/.test(txt) && !/ago/i.test(txt)) {
              author = txt;
            }
          }
        }
      }

      const thumbnail =
        pickBestThumbnail(tvm?.image?.sources) ||
        `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`;

      videos.push({
        id: rawId,
        index: startIndex + videos.length + 1,
        title: title || `Untitled video ${rawId}`,
        author: author || 'Unknown channel',
        durationSeconds,
        views,
        thumbnail,
        publishedText,
        url: `https://www.youtube.com/watch?v=${rawId}`,
      });
      continue;
    }

    // Legacy YouTube playlist layout (playlistVideoRenderer)
    const renderer = obj.playlistVideoRenderer as Record<string, unknown> | undefined;
    if (!renderer) continue;

    const rawId = renderer.videoId;
    if (typeof rawId !== 'string' || !VIDEO_ID_RE.test(rawId)) {
      unavailableCount++;
      continue;
    }

    const title = readText(renderer.title).trim();
    const isPrivateOrDeleted =
      !title ||
      title === '[Private video]' ||
      title === '[Deleted video]' ||
      renderer.isPlayable === false;

    const lengthSecondsRaw = Number(renderer.lengthSeconds || 0);
    const lengthText = readText(renderer.lengthText);
    const durationSeconds =
      Number.isFinite(lengthSecondsRaw) && lengthSecondsRaw > 0
        ? Math.round(lengthSecondsRaw)
        : parseClockDuration(lengthText);

    if (isPrivateOrDeleted && durationSeconds === 0) {
      unavailableCount++;
      continue;
    }

    const author =
      readText(renderer.shortBylineText).trim() ||
      readText(renderer.longBylineText).trim() ||
      'Unknown channel';

    // Extract view count & published text from videoInfo.runs when present
    let views: number | null = null;
    let publishedText: string | null = null;
    const videoInfo = renderer.videoInfo as { runs?: Array<{ text?: string }> } | undefined;
    if (Array.isArray(videoInfo?.runs)) {
      for (const run of videoInfo.runs) {
        const txt = typeof run?.text === 'string' ? run.text.trim() : '';
        if (!txt || txt === '•') continue;
        if (views === null && /view/i.test(txt)) {
          views = parseViewCountText(txt);
        } else if (!publishedText && /ago|streamed|premiered/i.test(txt)) {
          publishedText = txt;
        }
      }
    }

    const thumbnailObj = renderer.thumbnail as { thumbnails?: unknown } | undefined;
    const thumbnail =
      pickBestThumbnail(thumbnailObj?.thumbnails) ||
      `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`;

    videos.push({
      id: rawId,
      index: startIndex + videos.length + 1,
      title: title || `Untitled video ${rawId}`,
      author,
      durationSeconds,
      views,
      thumbnail,
      publishedText,
      url: `https://www.youtube.com/watch?v=${rawId}`,
    });
  }

  return { videos, continuationToken, unavailableCount };
}

async function fetchVideoViewCount(videoId: string): Promise<number | null> {
  if (!VIDEO_ID_RE.test(videoId)) return null;
  try {
    const html = await fetchTextWithLimit(
      `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Language': 'en-US,en;q=0.9',
        },
      },
      2 * 1024 * 1024
    );
    const match = /"viewCount":"(\d{1,15})"/.exec(html);
    if (match) {
      return Number(match[1]);
    }
    const metaMatch = /itemprop="interactionCount"\s+content="(\d{1,15})"/.exec(html);
    if (metaMatch) {
      return Number(metaMatch[1]);
    }
    return null;
  } catch {
    return null;
  }
}

async function enrichMissingViewCounts(videos: ServerPlaylistVideo[]): Promise<void> {
  const missing = videos.filter((v) => v.views === null).slice(0, VIEW_ENRICH_LIMIT);
  if (missing.length === 0) return;

  for (let i = 0; i < missing.length; i += VIEW_ENRICH_CONCURRENCY) {
    const batch = missing.slice(i, i + VIEW_ENRICH_CONCURRENCY);
    await Promise.all(
      batch.map(async (video) => {
        const count = await fetchVideoViewCount(video.id);
        if (count !== null && Number.isFinite(count)) {
          video.views = count;
        }
      })
    );
  }
}

function finalizeAnalysis(input: {
  playlistId: string;
  title: string;
  channelTitle: string;
  thumbnail: string | null;
  listedCount: number;
  unavailableCount: number;
  truncated: boolean;
  videos: ServerPlaylistVideo[];
  dataSource: 'youtube-api' | 'youtube-public';
}): ServerPlaylistAnalysis {
  const { videos } = input;
  const totalVideos = videos.length;
  const totalDurationSeconds = videos.reduce((acc, v) => acc + v.durationSeconds, 0);
  const avgDurationSeconds = totalVideos > 0 ? Math.round(totalDurationSeconds / totalVideos) : 0;

  const sortedDurations = [...videos].map((v) => v.durationSeconds).sort((a, b) => a - b);
  let medianDurationSeconds = 0;
  if (sortedDurations.length > 0) {
    const mid = Math.floor(sortedDurations.length / 2);
    medianDurationSeconds =
      sortedDurations.length % 2 === 1
        ? sortedDurations[mid]
        : Math.round((sortedDurations[mid - 1] + sortedDurations[mid]) / 2);
  }

  let mostPopularVideo: ServerPlaylistVideo | null = null;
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

  const playableWithDuration = videos.filter((v) => v.durationSeconds > 0);
  const longestVideo =
    playableWithDuration.length > 0
      ? playableWithDuration.reduce((max, v) => (v.durationSeconds > max.durationSeconds ? v : max))
      : null;
  const shortestVideo =
    playableWithDuration.length > 0
      ? playableWithDuration.reduce((min, v) => (v.durationSeconds < min.durationSeconds ? v : min))
      : null;

  return {
    playlistId: input.playlistId,
    playlistUrl: `https://www.youtube.com/playlist?list=${input.playlistId}`,
    title: input.title || 'YouTube Playlist',
    channelTitle: input.channelTitle || 'YouTube Creator',
    thumbnail: input.thumbnail || videos[0]?.thumbnail || null,
    totalVideos,
    listedCount: Math.max(input.listedCount, totalVideos + input.unavailableCount),
    unavailableCount: input.unavailableCount,
    truncated: input.truncated,
    totalDurationSeconds,
    avgDurationSeconds,
    medianDurationSeconds,
    totalViews,
    hasViewData,
    mostPopularVideo,
    longestVideo,
    shortestVideo,
    videos,
    dataSource: input.dataSource,
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchViaYouTubeDataApi(
  playlistId: string,
  apiKey: string
): Promise<ServerPlaylistAnalysis> {
  const base = 'https://www.googleapis.com/youtube/v3';

  const metaParams = new URLSearchParams({
    part: 'snippet,contentDetails',
    id: playlistId,
    key: apiKey,
  });
  const metaText = await fetchTextWithLimit(`${base}/playlists?${metaParams.toString()}`, {}, MAX_JSON_BYTES);
  const metaJson = JSON.parse(metaText) as {
    items?: Array<{
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: Record<string, { url?: string }>;
      };
      contentDetails?: { itemCount?: number };
    }>;
  };
  const playlistItem = metaJson.items?.[0];
  if (!playlistItem) {
    throw new UserInputError(
      'Playlist not found or is private. Make sure the playlist is Public or Unlisted.',
      404
    );
  }

  const title = playlistItem.snippet?.title || 'YouTube Playlist';
  const channelTitle = playlistItem.snippet?.channelTitle || 'YouTube Creator';
  const listedCount = Number(playlistItem.contentDetails?.itemCount || 0);
  const thumbs = playlistItem.snippet?.thumbnails || {};
  const playlistThumb = sanitizeThumbnailUrl(
    thumbs.maxres?.url || thumbs.standard?.url || thumbs.high?.url || thumbs.medium?.url || thumbs.default?.url
  );

  const videoRefs: Array<{ id: string; title: string; author: string; thumbnail: string | null; publishedAt: string | null }> = [];
  let unavailableCount = 0;
  let pageToken: string | undefined;
  let truncated = false;

  while (videoRefs.length < MAX_VIDEOS) {
    const params = new URLSearchParams({
      part: 'snippet,contentDetails',
      playlistId,
      maxResults: '50',
      key: apiKey,
    });
    if (pageToken) params.set('pageToken', pageToken);

    const listText = await fetchTextWithLimit(`${base}/playlistItems?${params.toString()}`, {}, MAX_JSON_BYTES);
    const listJson = JSON.parse(listText) as {
      nextPageToken?: string;
      items?: Array<{
        snippet?: {
          title?: string;
          videoOwnerChannelTitle?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: Record<string, { url?: string }>;
        };
        contentDetails?: { videoId?: string };
      }>;
    };

    for (const item of listJson.items || []) {
      const vid = item.contentDetails?.videoId;
      const vTitle = item.snippet?.title || '';
      if (!vid || !VIDEO_ID_RE.test(vid) || vTitle === 'Private video' || vTitle === 'Deleted video') {
        unavailableCount++;
        continue;
      }
      if (videoRefs.length >= MAX_VIDEOS) {
        truncated = true;
        break;
      }
      const vt = item.snippet?.thumbnails || {};
      videoRefs.push({
        id: vid,
        title: vTitle,
        author: item.snippet?.videoOwnerChannelTitle || item.snippet?.channelTitle || channelTitle,
        thumbnail:
          sanitizeThumbnailUrl(vt.high?.url || vt.medium?.url || vt.default?.url) ||
          `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        publishedAt: item.snippet?.publishedAt ? item.snippet.publishedAt.slice(0, 10) : null,
      });
    }

    if (videoRefs.length >= MAX_VIDEOS && listJson.nextPageToken) {
      truncated = true;
      break;
    }
    if (!listJson.nextPageToken) break;
    pageToken = listJson.nextPageToken;
  }

  const videoDetails = new Map<string, { duration: number; views: number | null; author?: string; title?: string }>();
  for (let i = 0; i < videoRefs.length; i += 50) {
    const batchIds = videoRefs.slice(i, i + 50).map((r) => r.id);
    const params = new URLSearchParams({
      part: 'contentDetails,statistics,snippet',
      id: batchIds.join(','),
      key: apiKey,
    });
    const detailText = await fetchTextWithLimit(`${base}/videos?${params.toString()}`, {}, MAX_JSON_BYTES);
    const detailJson = JSON.parse(detailText) as {
      items?: Array<{
        id?: string;
        snippet?: { title?: string; channelTitle?: string };
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string };
      }>;
    };
    for (const v of detailJson.items || []) {
      if (!v.id) continue;
      videoDetails.set(v.id, {
        duration: v.contentDetails?.duration ? parseIsoDuration(v.contentDetails.duration) : 0,
        views: v.statistics?.viewCount !== undefined ? Number(v.statistics.viewCount) : null,
        author: v.snippet?.channelTitle,
        title: v.snippet?.title,
      });
    }
  }

  const videos: ServerPlaylistVideo[] = [];
  for (const ref of videoRefs) {
    const detail = videoDetails.get(ref.id);
    if (!detail) {
      unavailableCount++;
      continue;
    }
    videos.push({
      id: ref.id,
      index: videos.length + 1,
      title: detail.title || ref.title,
      author: detail.author || ref.author,
      durationSeconds: detail.duration,
      views: detail.views,
      thumbnail: ref.thumbnail,
      publishedText: ref.publishedAt,
      url: `https://www.youtube.com/watch?v=${ref.id}`,
    });
  }

  return finalizeAnalysis({
    playlistId,
    title,
    channelTitle,
    thumbnail: playlistThumb,
    listedCount,
    unavailableCount,
    truncated,
    videos,
    dataSource: 'youtube-api',
  });
}

async function fetchViaPublicPage(playlistId: string): Promise<ServerPlaylistAnalysis> {
  const url = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}&hl=en`;
  const html = await fetchTextWithLimit(
    url,
    {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cookie': 'CONSENT=YES+cb.20230531-04-p0.en+FX+908',
      },
    },
    MAX_HTML_BYTES
  );

  const initialData = extractBalancedJson(html, 'var ytInitialData =') ||
    extractBalancedJson(html, 'window["ytInitialData"] =');

  if (!initialData || typeof initialData !== 'object') {
    throw new UserInputError(
      'Unable to read this playlist. Make sure it is Public or Unlisted and try again.',
      422
    );
  }

  // Check if YouTube reported an error alert (private/non-existent playlist)
  const alerts = (initialData as { alerts?: Array<{ alertRenderer?: { type?: string; text?: unknown } }> }).alerts;
  if (Array.isArray(alerts)) {
    for (const a of alerts) {
      const type = a?.alertRenderer?.type;
      const text = readText(a?.alertRenderer?.text);
      if (type === 'ERROR' || /does not exist|private|unavailable/i.test(text)) {
        throw new UserInputError(
          text || 'This playlist is private, unavailable, or does not exist.',
          404
        );
      }
    }
  }

  const root = initialData as Record<string, unknown>;
  const metadata = (root.metadata as Record<string, unknown> | undefined)
    ?.playlistMetadataRenderer as Record<string, unknown> | undefined;
  const microformat = (root.microformat as Record<string, unknown> | undefined)
    ?.microformatDataRenderer as Record<string, unknown> | undefined;

  let title =
    (typeof metadata?.title === 'string' && metadata.title) ||
    (typeof microformat?.title === 'string' && microformat.title) ||
    '';

  let channelTitle = '';
  let thumbnail: string | null = null;
  let listedCount = 0;

  const sidebarInfo = findObjectByKey(root.sidebar, 'playlistSidebarPrimaryInfoRenderer') as Record<
    string,
    unknown
  > | null;
  const sidebarSecondary = findObjectByKey(root.sidebar, 'playlistSidebarSecondaryInfoRenderer') as Record<
    string,
    unknown
  > | null;

  if (sidebarInfo) {
    if (!title) title = readText(sidebarInfo.title).trim();
    const stats = sidebarInfo.stats;
    if (Array.isArray(stats)) {
      for (const s of stats) {
        const sText = readText(s);
        if (/video/i.test(sText)) {
          listedCount = parseLooseCount(sText);
          break;
        }
      }
    }
    const thumbRend = (sidebarInfo.thumbnailRenderer as Record<string, unknown> | undefined)
      ?.playlistVideoThumbnailRenderer as Record<string, unknown> | undefined;
    const thumbObj = thumbRend?.thumbnail as { thumbnails?: unknown } | undefined;
    thumbnail = pickBestThumbnail(thumbObj?.thumbnails);
  }

  if (sidebarSecondary) {
    const owner = (sidebarSecondary.videoOwner as Record<string, unknown> | undefined)
      ?.videoOwnerRenderer as Record<string, unknown> | undefined;
    channelTitle = readText(owner?.title).trim();
  }

  // Fallback for newer YouTube pageHeaderRenderer layout
  if (!title || !channelTitle || listedCount === 0) {
    const pageHeader = findObjectByKey(root.header, 'pageHeaderViewModel') as Record<string, unknown> | null;
    if (pageHeader) {
      if (!title) {
        const titleObj = pageHeader.title as { dynamicTextViewModel?: { text?: { content?: string } } } | undefined;
        if (titleObj?.dynamicTextViewModel?.text?.content) {
          title = titleObj.dynamicTextViewModel.text.content;
        }
      }
      const metaRows = (pageHeader.metadata as { contentMetadataViewModel?: { metadataRows?: Array<{ metadataParts?: Array<{ text?: { content?: string } }> }> } } | undefined)
        ?.contentMetadataViewModel?.metadataRows;
      if (Array.isArray(metaRows)) {
        for (const row of metaRows) {
          for (const part of row.metadataParts || []) {
            const content = part?.text?.content?.trim() || '';
            if (!channelTitle && content && !/video|view|updated|playlist|public|unlisted/i.test(content)) {
              channelTitle = content.replace(/^by\s+/i, '');
            }
            if (listedCount === 0 && /video/i.test(content)) {
              listedCount = parseLooseCount(content);
            }
          }
        }
      }
    }
  }

  const videoListRenderer = findObjectByKey(
    root.contents,
    'playlistVideoListRenderer'
  ) as { contents?: unknown[] } | null;

  const itemSectionRenderer = !videoListRenderer
    ? (findObjectByKey(root.contents, 'itemSectionRenderer') as { contents?: unknown[] } | null)
    : null;

  const initialItems = Array.isArray(videoListRenderer?.contents)
    ? videoListRenderer.contents
    : Array.isArray(itemSectionRenderer?.contents)
      ? itemSectionRenderer.contents
      : null;

  if (!initialItems) {
    throw new UserInputError(
      'This playlist appears to be empty, private, or formatted in an unsupported way.',
      404
    );
  }

  const firstPage = parsePlaylistItems(initialItems, 0);
  const allVideos: ServerPlaylistVideo[] = [...firstPage.videos];
  let unavailableCount = firstPage.unavailableCount;
  let continuationToken = firstPage.continuationToken;
  let truncated = false;

  const innertubeKey = extractInnerTubeKey(html);
  const innertubeVersion = extractInnerTubeVersion(html);
  let pagesFetched = 1;

  while (continuationToken && innertubeKey && allVideos.length < MAX_VIDEOS && pagesFetched < 6) {
    try {
      const apiResText = await fetchTextWithLimit(
        `https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(innertubeKey)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': USER_AGENT,
            'Accept-Language': 'en-US,en;q=0.9',
          },
          body: JSON.stringify({
            context: {
              client: {
                clientName: 'WEB',
                clientVersion: innertubeVersion,
                hl: 'en',
                gl: 'US',
              },
            },
            continuation: continuationToken,
          }),
        },
        MAX_JSON_BYTES
      );
      const contJson = JSON.parse(apiResText) as {
        onResponseReceivedActions?: Array<{
          appendContinuationItemsAction?: { continuationItems?: unknown[] };
        }>;
      };
      const items =
        contJson.onResponseReceivedActions?.[0]?.appendContinuationItemsAction?.continuationItems;
      if (!Array.isArray(items) || items.length === 0) break;

      const parsed = parsePlaylistItems(items, allVideos.length);
      for (const vid of parsed.videos) {
        if (allVideos.length >= MAX_VIDEOS) {
          truncated = true;
          break;
        }
        allVideos.push(vid);
      }
      unavailableCount += parsed.unavailableCount;
      continuationToken = truncated ? null : parsed.continuationToken;
      pagesFetched++;
    } catch {
      break;
    }
  }

  if (continuationToken && allVideos.length >= MAX_VIDEOS) {
    truncated = true;
  }

  if (allVideos.length === 0) {
    throw new UserInputError(
      'No playable public videos were found in this playlist.',
      404
    );
  }

  // Enrich view counts when missing from playlist HTML (up to 40 videos to stay snappy)
  const missingViewsCount = allVideos.filter((v) => v.views === null).length;
  if (missingViewsCount > 0 && missingViewsCount === allVideos.length) {
    await enrichMissingViewCounts(allVideos);
  } else if (missingViewsCount > 0 && missingViewsCount <= 20) {
    await enrichMissingViewCounts(allVideos);
  }

  return finalizeAnalysis({
    playlistId,
    title: title || 'YouTube Playlist',
    channelTitle: channelTitle || allVideos[0]?.author || 'YouTube Creator',
    thumbnail: thumbnail || allVideos[0]?.thumbnail || null,
    listedCount,
    unavailableCount,
    truncated,
    videos: allVideos,
    dataSource: 'youtube-public',
  });
}

async function fetchViaInnerTubeBrowse(playlistId: string): Promise<ServerPlaylistAnalysis> {
  const apiResText = await fetchTextWithLimit(
    'https://www.youtube.com/youtubei/v1/browse',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
        'Origin': 'https://www.youtube.com',
        'Referer': `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20250101.00.00',
            hl: 'en',
            gl: 'US',
          },
        },
        browseId: `VL${playlistId}`,
      }),
    },
    MAX_JSON_BYTES
  );

  const root = JSON.parse(apiResText) as Record<string, unknown>;
  const alerts = (root as { alerts?: Array<{ alertRenderer?: { type?: string; text?: unknown } }> }).alerts;
  if (Array.isArray(alerts)) {
    for (const a of alerts) {
      const type = a?.alertRenderer?.type;
      const text = readText(a?.alertRenderer?.text);
      if (type === 'ERROR' || /does not exist|private|unavailable/i.test(text)) {
        throw new UserInputError(
          text || 'This playlist is private, unavailable, or does not exist.',
          404
        );
      }
    }
  }

  const metadata = (root.metadata as Record<string, unknown> | undefined)
    ?.playlistMetadataRenderer as Record<string, unknown> | undefined;
  let title = (typeof metadata?.title === 'string' && metadata.title) || '';
  let channelTitle = '';
  let thumbnail: string | null = null;
  let listedCount = 0;

  const pageHeader = findObjectByKey(root.header, 'pageHeaderViewModel') as Record<string, unknown> | null;
  if (pageHeader) {
    if (!title) {
      const titleObj = pageHeader.title as { dynamicTextViewModel?: { text?: { content?: string } } } | undefined;
      if (titleObj?.dynamicTextViewModel?.text?.content) {
        title = titleObj.dynamicTextViewModel.text.content;
      }
    }
    const metaRows = (
      pageHeader.metadata as {
        contentMetadataViewModel?: {
          metadataRows?: Array<{ metadataParts?: Array<{ text?: { content?: string } }> }>;
        };
      } | undefined
    )?.contentMetadataViewModel?.metadataRows;
    if (Array.isArray(metaRows)) {
      for (const row of metaRows) {
        for (const part of row.metadataParts || []) {
          const content = part?.text?.content?.trim() || '';
          if (!channelTitle && content && !/video|view|updated|playlist|public|unlisted/i.test(content)) {
            channelTitle = content.replace(/^by\s+/i, '');
          }
          if (listedCount === 0 && /video/i.test(content)) {
            listedCount = parseLooseCount(content);
          }
        }
      }
    }
  }

  const sidebarInfo = findObjectByKey(root.sidebar, 'playlistSidebarPrimaryInfoRenderer') as Record<
    string,
    unknown
  > | null;
  if (sidebarInfo) {
    if (!title) title = readText(sidebarInfo.title).trim();
    const thumbRend = (sidebarInfo.thumbnailRenderer as Record<string, unknown> | undefined)
      ?.playlistVideoThumbnailRenderer as Record<string, unknown> | undefined;
    const thumbObj = thumbRend?.thumbnail as { thumbnails?: unknown } | undefined;
    thumbnail = pickBestThumbnail(thumbObj?.thumbnails);
  }

  const videoListRenderer = findObjectByKey(
    root.contents,
    'playlistVideoListRenderer'
  ) as { contents?: unknown[] } | null;
  const itemSectionRenderer = !videoListRenderer
    ? (findObjectByKey(root.contents, 'itemSectionRenderer') as { contents?: unknown[] } | null)
    : null;
  const initialItems = Array.isArray(videoListRenderer?.contents)
    ? videoListRenderer.contents
    : Array.isArray(itemSectionRenderer?.contents)
      ? itemSectionRenderer.contents
      : null;

  if (!initialItems) {
    throw new UserInputError(
      'This playlist appears to be empty, private, or formatted in an unsupported way.',
      404
    );
  }

  const firstPage = parsePlaylistItems(initialItems, 0);
  const allVideos: ServerPlaylistVideo[] = [...firstPage.videos];
  let unavailableCount = firstPage.unavailableCount;
  let continuationToken = firstPage.continuationToken;
  let truncated = false;
  let pagesFetched = 1;

  while (continuationToken && allVideos.length < MAX_VIDEOS && pagesFetched < 6) {
    try {
      const contText = await fetchTextWithLimit(
        'https://www.youtube.com/youtubei/v1/browse',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': USER_AGENT,
            'Accept-Language': 'en-US,en;q=0.9',
            'Origin': 'https://www.youtube.com',
          },
          body: JSON.stringify({
            context: {
              client: {
                clientName: 'WEB',
                clientVersion: '2.20250101.00.00',
                hl: 'en',
                gl: 'US',
              },
            },
            continuation: continuationToken,
          }),
        },
        MAX_JSON_BYTES
      );
      const contJson = JSON.parse(contText) as {
        onResponseReceivedActions?: Array<{
          appendContinuationItemsAction?: { continuationItems?: unknown[] };
        }>;
      };
      const items =
        contJson.onResponseReceivedActions?.[0]?.appendContinuationItemsAction?.continuationItems;
      if (!Array.isArray(items) || items.length === 0) break;

      const parsed = parsePlaylistItems(items, allVideos.length);
      for (const vid of parsed.videos) {
        if (allVideos.length >= MAX_VIDEOS) {
          truncated = true;
          break;
        }
        allVideos.push(vid);
      }
      unavailableCount += parsed.unavailableCount;
      continuationToken = truncated ? null : parsed.continuationToken;
      pagesFetched++;
    } catch {
      break;
    }
  }

  if (continuationToken && allVideos.length >= MAX_VIDEOS) {
    truncated = true;
  }

  if (allVideos.length === 0) {
    throw new UserInputError('No playable public videos were found in this playlist.', 404);
  }

  const missingViewsCount = allVideos.filter((v) => v.views === null).length;
  if (missingViewsCount > 0 && (missingViewsCount === allVideos.length || missingViewsCount <= 20)) {
    await enrichMissingViewCounts(allVideos);
  }

  return finalizeAnalysis({
    playlistId,
    title: title || 'YouTube Playlist',
    channelTitle: channelTitle || allVideos[0]?.author || 'YouTube Creator',
    thumbnail: thumbnail || allVideos[0]?.thumbnail || null,
    listedCount,
    unavailableCount,
    truncated,
    videos: allVideos,
    dataSource: 'youtube-public',
  });
}

export async function analyzeYouTubePlaylist(rawUrl: string): Promise<ServerPlaylistAnalysis> {
  const playlistId = extractPlaylistId(rawUrl);
  const cached = getCached(playlistId);
  if (cached) return cached;

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  let result: ServerPlaylistAnalysis;

  if (apiKey) {
    try {
      result = await fetchViaYouTubeDataApi(playlistId, apiKey);
    } catch (err) {
      if (err instanceof UserInputError) throw err;
      try {
        result = await fetchViaPublicPage(playlistId);
      } catch (pageErr) {
        if (pageErr instanceof UserInputError && pageErr.status === 404) throw pageErr;
        result = await fetchViaInnerTubeBrowse(playlistId);
      }
    }
  } else {
    try {
      result = await fetchViaPublicPage(playlistId);
    } catch (pageErr) {
      if (pageErr instanceof UserInputError && pageErr.status === 404) throw pageErr;
      result = await fetchViaInnerTubeBrowse(playlistId);
    }
  }

  setCached(playlistId, result);
  return result;
}
