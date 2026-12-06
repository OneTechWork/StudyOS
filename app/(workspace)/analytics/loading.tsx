export default function AnalyticsLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-5">
        <div className="space-y-2">
          <div className="h-6 w-44 animate-pulse rounded-md bg-surface-elevated" />
          <div className="h-4 w-72 animate-pulse rounded-md bg-surface-elevated/70" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-surface-elevated" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-xl border border-border bg-surface"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-xl border border-border bg-surface lg:col-span-7" />
        <div className="h-80 animate-pulse rounded-xl border border-border bg-surface lg:col-span-5" />
      </div>
    </div>
  );
}
