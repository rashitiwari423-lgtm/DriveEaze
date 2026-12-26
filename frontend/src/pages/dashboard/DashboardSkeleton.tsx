export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading Owner Dashboard">
      {/* Header skeleton */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-control bg-brand-surface border border-line" />
          <div className="h-4 w-80 animate-pulse rounded-control bg-brand-surface border border-line" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-32 animate-pulse rounded-control bg-brand-surface border border-line" />
          <div className="h-10 w-32 animate-pulse rounded-control bg-brand-gold-soft" />
        </div>
      </div>

      {/* 6 KPI Card skeletons */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-card border border-line bg-brand-surface p-5"
          >
            <div className="flex justify-between">
              <div className="h-3 w-24 rounded bg-brand-cream" />
              <div className="h-9 w-9 rounded-panel bg-brand-purple-tint" />
            </div>
            <div className="mt-4 h-7 w-20 rounded bg-brand-cream" />
            <div className="mt-3 h-3 w-28 rounded bg-brand-cream" />
          </div>
        ))}
      </div>

      {/* Timetable skeleton */}
      <div className="h-96 animate-pulse rounded-card border border-line bg-brand-surface p-6">
        <div className="mb-4 flex justify-between">
          <div className="h-5 w-48 rounded bg-brand-cream" />
          <div className="h-8 w-52 rounded bg-brand-cream" />
        </div>
        <div className="h-72 rounded-panel bg-brand-cream-soft border border-line" />
      </div>

      {/* Charts & Progress skeleton */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7 h-80 animate-pulse rounded-card border border-line bg-brand-surface p-6" />
        <div className="xl:col-span-5 h-80 animate-pulse rounded-card border border-line bg-brand-surface p-6" />
      </div>
    </div>
  );
}
