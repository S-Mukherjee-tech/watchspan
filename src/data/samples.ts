export interface SamplePlaylist {
  label: string;
  creator: string;
  url: string;
}

// Real public YouTube playlists for one-click live analysis (fetched dynamically from YouTube)
export const SAMPLE_PLAYLISTS: SamplePlaylist[] = [
  {
    label: 'Essence of Linear Algebra',
    creator: '3Blue1Brown',
    url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab',
  },
  {
    label: 'CS50x 2024 Lectures',
    creator: 'Harvard CS50',
    url: 'https://www.youtube.com/playlist?list=PLhQjrBD2T381WAHyx1pq-sBfykqMBI7V4',
  },
  {
    label: 'Essence of Calculus',
    creator: '3Blue1Brown',
    url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr',
  },
];
