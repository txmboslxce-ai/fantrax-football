// Shown instantly while My Team's data loads, so a tap always responds.
export default function MyTeamLoading() {
  return (
    <div className="-mx-4 -mt-6 animate-pulse sm:mx-auto sm:mt-0 sm:max-w-xl" aria-busy="true" aria-label="Loading your team">
      <div className="space-y-2 px-4 pt-4">
        <div className="h-4 w-48 rounded bg-slate-200" />
        <div className="h-4 w-32 rounded bg-slate-200" />
      </div>
      <div className="mx-4 mt-4 h-32 rounded-2xl bg-amber-100" />
      <div className="mx-4 mt-5 h-6 w-28 rounded bg-slate-200" />
      <div className="mt-4 border-t border-slate-200">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex h-14 items-center gap-3 border-b border-slate-200 px-4">
            <div className="h-7 w-7 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-32 rounded bg-slate-200" />
              <div className="h-3 w-24 rounded bg-slate-100" />
            </div>
            <div className="h-6 w-16 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
