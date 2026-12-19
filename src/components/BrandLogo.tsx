import { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  showBadge?: boolean;
}

export function BrandMark({ className = 'h-7 w-7' }: { className?: string }) {
  const uid = useId();
  const bgId = `ws-bg-${uid}`;
  const ringId = `ws-ring-${uid}`;
  const playId = `ws-play-${uid}`;
  const rimId = `ws-rim-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#172546" />
          <stop offset="55%" stopColor="#0b1224" />
          <stop offset="100%" stopColor="#060a16" />
        </linearGradient>
        <linearGradient id={ringId} x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="50%" stopColor="var(--accent)" />
          <stop offset="100%" stopColor="var(--accent-secondary)" />
        </linearGradient>
        <linearGradient id={playId} x1="25" y1="21" x2="43" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#bae6fd" />
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="15.25" stroke={`url(#${rimId})`} strokeWidth="1.5" />
      <circle cx="32" cy="32" r="18" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="4.5" />
      <path
        d="M 32 14 A 18 18 0 1 1 16.4 41"
        stroke={`url(#${ringId})`}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="32" cy="14" r="2.6" fill="#e0f2fe" />
      <path
        d="M 27.6 24.4 C 27.6 22.9 29.25 22 30.5 22.75 L 40.3 28.85 C 41.5 29.6 41.5 31.35 40.3 32.1 L 30.5 38.2 C 29.25 38.95 27.6 38.05 27.6 36.55 Z"
        fill={`url(#${playId})`}
        transform="translate(0 1.5)"
      />
    </svg>
  );
}

export function BrandLogo({ size = 'sm', showBadge = true }: BrandLogoProps) {
  const iconClass = size === 'md' ? 'h-9 w-9 drop-shadow-[0_6px_16px_rgba(10,132,255,0.28)]' : 'h-7 w-7 drop-shadow-[0_4px_12px_rgba(10,132,255,0.24)]';
  const textClass =
    size === 'md'
      ? 'text-[22px] tracking-[-0.032em]'
      : 'text-[18px] tracking-[-0.03em]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {showBadge && <BrandMark className={iconClass} />}
      <span className={`font-brand leading-none ${textClass}`}>
        <span className="font-bold text-slate-950 dark:text-white">Watch</span>
        <span className="font-bold accent-text">Span</span>
      </span>
    </span>
  );
}
