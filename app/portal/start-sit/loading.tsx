// Shown instantly while Start or sit loads, so a tap always responds.
export default function StartSitLoading() {
  return (
    <div className="-mx-4 -mt-6 animate-pulse px-4 pt-4 sm:mx-auto sm:mt-0 sm:max-w-xl" aria-busy="true" aria-label="Loading your squad">
      <div className="h-4 w-40 rounded bg-slate-200" />
      <div className="mt-3 flex gap-3">
        <div className="h-60 flex-1 rounded-2xl bg-slate-200" />
        <div className="h-60 flex-1 rounded-2xl bg-slate-200" />
      </div>
      <div className="mt-3 h-24 rounded-2xl bg-emerald-100" />
      <div className="mt-3 h-12 rounded-xl bg-amber-100" />
    </div>
  );
}
