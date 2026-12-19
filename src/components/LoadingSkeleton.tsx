export function LoadingSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Analyzing playlist">
      {/* Playlist header skeleton */}
      <div className="liquid-panel flex flex-col gap-5 rounded-[30px] p-6 sm:flex-row sm:items-center">
        <div className="skeleton-shimmer h-28 w-48 shrink-0 rounded-2xl" />
        <div className="flex-1 space-y-3">
          <div className="skeleton-shimmer h-6 w-2/3 rounded-lg" />
          <div className="skeleton-shimmer h-4 w-1/3 rounded-lg" />
          <div className="skeleton-shimmer h-4 w-1/4 rounded-lg" />
        </div>
      </div>

      {/* 4 KPI cards skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="liquid-panel rounded-[24px] p-5 space-y-3">
            <div className="skeleton-shimmer h-3.5 w-24 rounded-md" />
            <div className="skeleton-shimmer h-8 w-32 rounded-lg" />
            <div className="skeleton-shimmer h-3 w-28 rounded-md" />
          </div>
        ))}
      </div>

      {/* Speed lab skeleton */}
      <div className="liquid-panel rounded-[30px] p-6 sm:p-8 space-y-6">
        <div className="skeleton-shimmer h-6 w-52 rounded-lg" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton-shimmer h-24 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton-shimmer h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}
