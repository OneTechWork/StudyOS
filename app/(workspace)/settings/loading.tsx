export default function SettingsLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 border-b border-border pb-5">
        <div className="h-6 w-36 animate-pulse rounded-md bg-surface-elevated" />
        <div className="h-4 w-80 animate-pulse rounded-md bg-surface-elevated/70" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-3">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-14 animate-pulse rounded-xl border border-border bg-surface"
            />
          ))}
        </div>

        <div className="space-y-6 lg:col-span-9">
          <div className="h-28 animate-pulse rounded-xl border border-border bg-surface" />
          <div className="h-80 animate-pulse rounded-xl border border-border bg-surface" />
        </div>
      </div>
    </div>
  );
}
