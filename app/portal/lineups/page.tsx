import PredictedLineupPitch from "@/components/portal/PredictedLineupPitch";
import { loadLineups } from "@/app/portal/lineups/loadLineups";
import PhoneMatches from "@/app/portal/lineups/PhoneMatches";
import { wantsPhoneView } from "@/lib/portal/phoneView";

type PageProps = {
  searchParams: Promise<{ view?: string | string[] }>;
};

export default async function LineupsPage({ searchParams }: PageProps) {
  const { view } = await searchParams;
  const { gameweek, fixtureLineups } = await loadLineups();

  // Phones get a list of matches that open one at a time; desktop and tablet
  // keep every pitch on one page.
  if (await wantsPhoneView(view)) {
    return <PhoneMatches gameweek={gameweek} fixtureLineups={fixtureLineups} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-brand-dark sm:text-4xl">Predicted Lineups</h1>
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Gameweek {gameweek}</p>
        <p className="mt-2 text-sm text-brand-dark/70">Predicted line ups as per RotoWire.</p>
      </div>

      {fixtureLineups.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-500">
          No fixtures found for gameweek {gameweek}.
        </div>
      ) : (
        <div className="grid gap-4">
          {fixtureLineups.map((fixtureLineup) => (
            <div key={fixtureLineup.fixture.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="font-bold text-brand-dark">
                  {fixtureLineup.homeTeamLabel} vs {fixtureLineup.awayTeamLabel}
                </p>
                {fixtureLineup.status ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      fixtureLineup.status === "confirmed" ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {fixtureLineup.status === "confirmed" ? "Confirmed" : "Predicted"}
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                    Not yet available
                  </span>
                )}
              </div>

              {fixtureLineup.fixture.kickoff_at ? (
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(fixtureLineup.fixture.kickoff_at).toLocaleString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              ) : null}

              <div className="mt-3">
                <PredictedLineupPitch
                  home={{ teamLabel: fixtureLineup.homeTeamLabel, players: fixtureLineup.homePlayers, injuries: fixtureLineup.homeInjuries }}
                  away={{ teamLabel: fixtureLineup.awayTeamLabel, players: fixtureLineup.awayPlayers, injuries: fixtureLineup.awayInjuries }}
                />
              </div>

              {fixtureLineup.fetchedAt ? (
                <p className="mt-3 text-[11px] italic text-slate-400">
                  Last updated {new Date(fixtureLineup.fetchedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
