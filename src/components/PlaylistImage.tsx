import { Play } from 'lucide-react';
import { useState } from 'react';

interface PlaylistImageProps {
  src: string | null;
  alt: string;
  className?: string;
}

export function PlaylistImage({ src, alt, className = '' }: PlaylistImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 text-slate-500 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400 ${className}`}
        aria-label={alt}
      >
        <Play className="h-6 w-6 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
