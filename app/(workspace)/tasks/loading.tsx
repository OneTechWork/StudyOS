export default function TasksLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-5">
        <div className="space-y-2">
          <div className="h-6 w-44 animate-pulse rounded-md bg-surface-elevated" />
          <div className="h-4 w-72 animate-pulse rounded-md bg-surface-elevated/70" />
        </div>
        <div className="h-9 w-28 animate-pulse rounded-lg bg-surface-elevated" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-20 animate-pulse rounded-xl border border-border bg-surface"
          />
        ))}
      </div>

      <div className="space-y-2.5">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-16 animate-pulse rounded-xl border border-border bg-surface"
          />
        ))}
      </div>
    </div>
  );
}
