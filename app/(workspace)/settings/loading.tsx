export default function SettingsLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="h-8 w-44 rounded-xl bg-white/[0.06]" />
      <div className="h-11 w-full rounded-2xl bg-white/[0.04] lg:hidden" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-24 rounded-3xl border border-white/[0.08] bg-white/[0.03] lg:col-span-3 lg:h-72" />
        <div className="h-80 rounded-3xl border border-white/[0.08] bg-white/[0.03] lg:col-span-9" />
      </div>
    </div>
  );
}
