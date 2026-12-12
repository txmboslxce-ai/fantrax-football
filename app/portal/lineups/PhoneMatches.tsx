import Link from "next/link";
import LocalTime from "@/app/portal/my-team/LocalTime";
import PredictedLineupPitch from "@/components/portal/PredictedLineupPitch";
import type { FixtureLineup } from "@/app/portal/lineups/loadLineups";
import { fullViewHref } from "@/lib/portal/phoneView";
import { createServerSupabaseClient } from "@/lib/supabase-server";

type MyPlayer = { id: string; name: string; team: string };

// The user's own players, so each match can say how many of theirs are in it.
// Optional: without a league the list simply leaves the counts out.
async function loadMyPlayers(): Promise<MyPlayer[]> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: profile } = await supabase
    .from("profiles")
    .select("fantrax_league_id, fantrax_team_id")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.fantrax_league_id || !profile.fantrax_team_id) return [];

  const { data: roster } = await supabase
    .from("league_rosters")
    .select("player_id")
    .eq("profile_id", user.id)
    .eq("league_id", profile.fantrax_league_id)
    .eq("team_id", profile.fantrax_team_id);
  const ids = (roster ?? []).map((row) => row.player_id as string);
  if (ids.length === 0) return [];

  const { data: players } = await supabase.from("players").select("id, name, team").in("id", ids);
  return (players ?? []) as MyPlayer[];
}

function myPlayerStatus(lineup: FixtureLineup, player: MyPlayer): string {
  const isHome = lineup.fixture.home_team === player.team;
  const starters = isHome ? lineup.homePlayers : lineup.awayPlayers;
  const injuries = isHome ? lineup.homeInjuries : lineup.awayInjuries;
  if (starters.some((p) => p.id === player.id)) return "starts";
  if (injuries.some((p) => p.id === player.id)) return "out";
  if (lineup.status) return "bench";
  return "lineup not out";
}

function StatusChip({ status }: { status: FixtureLineup["status"] }) {
  if (status === "confirmed") {
    return <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900">Confirmed</span>;
  }
  if (status === "predicted") {
    return <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-950">Predicted</span>;
  }
  return <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Not out yet</span>;
}

export default async function PhoneMatches({ gameweek, fixtureLineups }: { gameweek: number; fixtureLineups: FixtureLineup[] }) {
  const myPlayers = await loadMyPlayers();

  return (
    <div className="-mx-4 -mt-6 bg-brand-cream/50 pb-4 pt-4 sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-2xl">
      <div className="flex items-center justify-between gap-3 px-4">
        <h1 className="font-heading text-2xl font-bold leading-7 text-brand-dark">Gameweek {gameweek}</h1>
        <Link href="/portal/fixtures" prefetch={false} className="text-sm font-semibold text-brand-green underline">
          All fixtures
        </Link>
      </div>
      <p className="px-4 text-sm text-slate-600">Tap a match for the predicted lineups.</p>

      {fixtureLineups.length === 0 ? (
        <p className="mx-4 mt-4 rounded-2xl bg-white p-6 text-center text-sm text-slate-600">
          No fixtures found for gameweek {gameweek}.
        </p>
      ) : (
        <ul className="mt-3 border-t border-slate-200 bg-white">
          {fixtureLineups.map((lineup) => {
            const { fixture } = lineup;
            const mine = myPlayers.filter((p) => p.team === fixture.home_team || p.team === fixture.away_team);
            return (
              <li key={fixture.id} className="border-b border-slate-200">
                <details className="group">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold leading-[22px] text-brand-dark">
                        {fixture.home_team} v {fixture.away_team}
                      </span>
                      <span className="block text-[13px] leading-[18px] text-slate-600">
                        {fixture.kickoff_at ? <LocalTime iso={fixture.kickoff_at} /> : "Kickoff TBC"}
                        {mine.length > 0 ? (
                          <span className="font-semibold text-brand-green"> · {mine.length} of yours</span>
                        ) : null}
                      </span>
                    </span>
                    <StatusChip status={lineup.status} />
                    <svg
                      aria-hidden="true"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0 text-slate-500 transition-transform group-open:rotate-90"
                    >
                      <path d="M9 5l7 7-7 7" />
                    </svg>
                  </summary>

                  <div className="space-y-3 bg-brand-cream/40 px-3 pb-4 pt-1">
                    {mine.length > 0 ? (
                      <p className="px-1 text-sm text-brand-dark">
                        <span className="font-semibold">Yours: </span>
                        {mine.map((p, index) => (
                          <span key={p.id}>
                            {index > 0 ? ", " : ""}
                            <Link href={`/portal/players/${p.id}`} prefetch={false} className="font-semibold underline">
                              {p.name}
                            </Link>{" "}
                            {myPlayerStatus(lineup, p)}
                          </span>
                        ))}
                      </p>
                    ) : null}
                    {lineup.status ? (
                      <PredictedLineupPitch
                        home={{ teamLabel: lineup.homeTeamLabel, players: lineup.homePlayers, injuries: lineup.homeInjuries }}
                        away={{ teamLabel: lineup.awayTeamLabel, players: lineup.awayPlayers, injuries: lineup.awayInjuries }}
                      />
                    ) : (
                      <p className="rounded-xl bg-white p-4 text-sm text-slate-600">
                        RotoWire hasn&apos;t published lineups for this match yet.
                      </p>
                    )}
                    <Link
                      href={`/portal/fixtures/${fixture.id}`}
                      prefetch={false}
                      className="block px-1 text-sm font-semibold text-brand-green underline"
                    >
                      Match page
                    </Link>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}

      <p className="px-4 pt-3 text-xs text-slate-500">
        Predicted lineups from RotoWire until teams are confirmed.{" "}
        <Link href={fullViewHref("/portal/lineups")} prefetch={false} className="underline">
          Show every pitch at once
        </Link>
      </p>
    </div>
  );
}
