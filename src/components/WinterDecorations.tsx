import { useId } from 'react';

/**
 * Purely decorative seasonal Christmas & New Year accents that layer gracefully
 * onto WatchSpan's existing glass surfaces without altering layout or spacing.
 */

export function HolidayLightsGarland({ isDark }: { isDark: boolean }) {
  // Subtle alternating warm champagne gold, glacier ice, festive emerald, and soft berry ruby
  const bulbs = [
    { x: 4, color: '#fde68a', glow: 'rgba(253, 230, 138, 0.72)', delay: '0s', drop: 7 },
    { x: 11, color: '#bae6fd', glow: 'rgba(186, 230, 253, 0.70)', delay: '0.6s', drop: 11 },
    { x: 18, color: '#fca5a5', glow: 'rgba(252, 165, 165, 0.65)', delay: '1.2s', drop: 9 },
    { x: 25, color: '#6ee7b7', glow: 'rgba(110, 231, 183, 0.65)', delay: '0.3s', drop: 12 },
    { x: 32, color: '#fef3c7', glow: 'rgba(254, 243, 199, 0.75)', delay: '1.5s', drop: 8 },
    { x: 39, color: '#93c5fd', glow: 'rgba(147, 197, 253, 0.68)', delay: '0.9s', drop: 11 },
    { x: 46, color: '#fde68a', glow: 'rgba(253, 230, 138, 0.72)', delay: '1.8s', drop: 9 },
    { x: 54, color: '#fca5a5', glow: 'rgba(252, 165, 165, 0.65)', delay: '0.4s', drop: 10 },
    { x: 61, color: '#bae6fd', glow: 'rgba(186, 230, 253, 0.72)', delay: '1.1s', drop: 12 },
    { x: 68, color: '#6ee7b7', glow: 'rgba(110, 231, 183, 0.65)', delay: '1.6s', drop: 8 },
    { x: 75, color: '#fef3c7', glow: 'rgba(254, 243, 199, 0.75)', delay: '0.2s', drop: 11 },
    { x: 82, color: '#fca5a5', glow: 'rgba(252, 165, 165, 0.65)', delay: '1.4s', drop: 9 },
    { x: 89, color: '#93c5fd', glow: 'rgba(147, 197, 253, 0.68)', delay: '0.7s', drop: 12 },
    { x: 96, color: '#fde68a', glow: 'rgba(253, 230, 138, 0.72)', delay: '1.9s', drop: 7 },
  ];

  const wireColor = isDark ? 'rgba(203, 213, 225, 0.24)' : 'rgba(71, 85, 105, 0.22)';

  return (
    <div
      className="winter-overlay pointer-events-none absolute inset-x-7 -bottom-[15px] h-4 overflow-visible sm:inset-x-9"
      aria-hidden="true"
    >
      {/* Delicate scalloped light cord */}
      <svg
        viewBox="0 0 1000 22"
        preserveAspectRatio="none"
        className="h-3.5 w-full overflow-visible"
        fill="none"
      >
        <path
          d="M 0 1 Q 125 14 250 3 Q 375 15 500 3 Q 625 15 750 3 Q 875 14 1000 1"
          stroke={wireColor}
          strokeWidth="1.2"
        />
      </svg>

      {/* Softly twinkling micro-bulbs */}
      {bulbs.map((b) => (
        <span
          key={b.x}
          className="holiday-bulb absolute block rounded-full"
          style={{
            left: `${b.x}%`,
            top: `${b.drop - 2}px`,
            width: '6px',
            height: '8px',
            backgroundColor: b.color,
            boxShadow: isDark
              ? `0 0 8px 2px ${b.glow}, 0 0 16px 4px ${b.glow}`
              : `0 0 6px 1px ${b.glow}`,
            animationDelay: b.delay,
          }}
        />
      ))}
    </div>
  );
}

/** Soft sculpted snowdrift caps resting lightly along the upper shoulders of a glass capsule */
export function SnowCapAccent({
  side = 'both',
  compact = false,
}: {
  side?: 'left' | 'right' | 'both';
  compact?: boolean;
}) {
  const uid = useId();
  const leftId = `snowCapL-${uid}`;
  const rightId = `snowCapR-${uid}`;
  const heightClass = compact ? 'h-2.5' : 'h-3';
  return (
    <div
      className="winter-overlay pointer-events-none absolute inset-x-0 -top-[5px] z-20 flex items-end justify-between px-6 sm:px-8"
      aria-hidden="true"
    >
      {(side === 'left' || side === 'both') ? (
        <svg
          viewBox="0 0 120 16"
          fill="none"
          className={`${heightClass} w-20 sm:w-28 drop-shadow-[0_1px_3px_rgba(148,184,228,0.35)]`}
        >
          <path
            d="M 2 14 C 14 14 18 4 36 4 C 50 4 56 9 72 8 C 88 7 98 11 118 14 Z"
            fill={`url(#${leftId})`}
          />
          <path
            d="M 12 10 C 20 5 30 5 38 5 C 48 5 55 9 66 9"
            stroke="rgba(255,255,255,0.95)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id={leftId} x1="0" y1="0" x2="0" y2="16" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="70%" stopColor="#e8f3ff" />
              <stop offset="100%" stopColor="#cde3fb" stopOpacity="0.88" />
            </linearGradient>
          </defs>
        </svg>
      ) : <span />}

      {(side === 'right' || side === 'both') ? (
        <svg
          viewBox="0 0 110 16"
          fill="none"
          className={`${heightClass} w-16 sm:w-24 drop-shadow-[0_1px_3px_rgba(148,184,228,0.35)]`}
        >
          <path
            d="M 2 14 C 22 12 32 6 52 7 C 66 8 74 3 88 4 C 98 5 102 12 108 14 Z"
            fill={`url(#${rightId})`}
          />
          <path
            d="M 38 9 C 48 7 58 9 72 6 C 82 4 92 5 98 9"
            stroke="rgba(255,255,255,0.95)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id={rightId} x1="0" y1="0" x2="0" y2="16" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="70%" stopColor="#e8f3ff" />
              <stop offset="100%" stopColor="#cde3fb" stopOpacity="0.88" />
            </linearGradient>
          </defs>
        </svg>
      ) : <span />}
    </div>
  );
}
