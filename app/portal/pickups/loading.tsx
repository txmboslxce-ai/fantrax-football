// Shown instantly while Pickups loads, so a tap always responds.
export default function PickupsLoading() {
  return (
    <div className="-mx-4 -mt-6 animate-pulse sm:mx-auto sm:mt-0 sm:max-w-xl" aria-busy="true" aria-label="Loading pickups">
      <div className="px-4 pt-4">
        <div className="h-4 w-40 rounded bg-slate-200" />
      </div>
      <div className="flex gap-2 px-4 py-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="h-11 flex-1 rounded-full bg-slate-200" />
        ))}
      </div>
      <div className="mx-4 mb-2 h-11 w-48 rounded-xl bg-slate-200" />
      <div className="border-t border-slate-200">
        {Array.from({ length: 9 }, (_, index) => (
          <div key={index} className="flex h-[68px] items-center gap-3 border-b border-slate-200 px-4">
            <div className="h-5 w-5 rounded bg-slate-200" />
            <div className="h-7 w-7 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-32 rounded bg-slate-200" />
              <div className="h-3 w-40 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
