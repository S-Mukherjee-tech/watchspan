export interface PlaylistVideo {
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

export interface PlaylistAnalysis {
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
  mostPopularVideo: PlaylistVideo | null;
  longestVideo: PlaylistVideo | null;
  shortestVideo: PlaylistVideo | null;
  videos: PlaylistVideo[];
  dataSource: 'youtube-api' | 'youtube-public';
  fetchedAt: string;
}

export interface HistoryEntry {
  playlistId: string;
  playlistUrl: string;
  title: string;
  channelTitle: string;
  thumbnail: string | null;
  totalVideos: number;
  totalDurationSeconds: number;
  analyzedAt: string;
  data: PlaylistAnalysis;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type GlassIntensity = 'subtle' | 'balanced' | 'liquid';

export type BackdropStyle = 'glass' | 'spotlight' | 'silk' | 'pure';

export interface ThemePreset {
  id: string;
  name: string;
  accent: string;
  secondary: string;
  description: string;
}

export type ActiveTab = 'overview' | 'speeds' | 'insights' | 'videos' | 'history';
