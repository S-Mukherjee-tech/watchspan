import type { GlassIntensity, ThemeMode, ThemePreset } from '../types/playlist';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'glacier',
    name: 'Glacier',
    accent: '#0a84ff',
    secondary: '#38bdf8',
    description: 'Cool Apple blue',
  },
  {
    id: 'iris',
    name: 'Iris',
    accent: '#6366f1',
    secondary: '#a78bfa',
    description: 'Soft studio indigo',
  },
  {
    id: 'emerald',
    name: 'Alpine',
    accent: '#0d9488',
    secondary: '#34d399',
    description: 'Teal & mint glass',
  },
  {
    id: 'amber',
    name: 'Solstice',
    accent: '#d97706',
    secondary: '#fbbf24',
    description: 'Warm amber glow',
  },
  {
    id: 'rose',
    name: 'Coral',
    accent: '#e11d48',
    secondary: '#fb7185',
    description: 'Crimson rose tint',
  },
];

export const GLASS_BLUR_MAP: Record<GlassIntensity, number> = {
  subtle: 14,
  balanced: 24,
  liquid: 34,
};

export function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '10, 132, 255';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  );
}

// Shift hue slightly for harmonious dual-tone liquid gradients when user picks a custom color
export function deriveSecondaryHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#38bdf8';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  const h2 = (h + 0.085) % 1;
  const l2 = Math.min(0.72, l + 0.1);
  const s2 = Math.min(0.95, Math.max(0.45, s));

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = l2 < 0.5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2;
  const p = 2 * l2 - q;
  return rgbToHex(
    hue2rgb(p, q, h2 + 1 / 3) * 255,
    hue2rgb(p, q, h2) * 255,
    hue2rgb(p, q, h2 - 1 / 3) * 255
  );
}

export function applyThemeToDocument(
  mode: ThemeMode,
  accentHex: string,
  secondaryHex: string,
  intensity: GlassIntensity
) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);

  root.classList.toggle('dark', isDark);
  root.style.setProperty('--accent', accentHex);
  root.style.setProperty('--accent-secondary', secondaryHex);
  root.style.setProperty('--accent-rgb', hexToRgbTuple(accentHex));
  root.style.setProperty('--accent-secondary-rgb', hexToRgbTuple(secondaryHex));
  root.style.setProperty('--glass-blur', `${GLASS_BLUR_MAP[intensity]}px`);
}
