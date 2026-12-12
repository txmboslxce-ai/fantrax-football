import Link from "next/link";
import LocalTime from "@/app/portal/my-team/LocalTime";
import type { MyTeamData, MyTeamPlayer } from "@/lib/portal/myTeam";
import { positionBadgeClass } from "@/lib/portal/positionBadge";

type StatusPill = { label: string; className: string };

function statusPill(player: MyTeamPlayer): StatusPill {
  const chance = player.chanceOfPlaying;
  if (chance === 0) {
    const label = player.availabilityStatus === "s" ? "Suspended" : player.availabilityStatus === "i" ? "Injured" : "Out";
    return { label, className: "bg-red-100 text-red-900" };
  }
  if (chance != null && chance < 100) {
    return { label: `Doubt ${chance}%`, className: "bg-amber-300 text-brand-dark" };
  }

  switch (player.lineupStatus) {
    case "starts":
      return { label: player.lineupConfirmed ? "Starting" : "Starts", className: "bg-emerald-100 text-emerald-900" };
    case "bench":
      return { label: "Bench", className: "bg-amber-100 text-amber-950" };
    case "out":
      return { label: "Out", className: "bg-red-100 text-red-900" };
    case "no-match":
      return { label: "No match", className: "bg-slate-200 text-slate-800" };
    default:
      return { label: "Lineup TBC", className: "bg-slate-100 text-slate-700" };
  }
}

function positionLetter(position: MyTeamPlayer["position"]): string {
  return position === "GK" ? "G" : position.charAt(0);
}

function fixtureLabel(player: MyTeamPlayer): string {
  if (!player.opponent) return "No match";
  return `v ${player.opponent} (${player.isHome ? "H" : "A"})`;
}

function EmptyState({ title, body, href, cta }: { title: string; body: string; href: string; cta: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-brand-cream/60 p-6 text-center">
      <h2 className="font-heading text-2xl font-bold text-brand-dark">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600">{body}</p>
      <Link
        href={href}
        prefetch={false}
        className="mt-5 inline-flex h-12 items-center rounded-xl bg-brand-green px-6 text-base font-semibold text-brand-cream"
      >
        {cta}
      </Link>
    </div>
  );
}

export default function MyTeamView({ data }: { data: MyTeamData }) {
  if (data.state === "no-league") {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="sr-only md:not-sr-only md:text-4xl md:font-black">My Team</h1>
        <EmptyState
          title="Connect your Fantrax league"
          body="Link your league once and this page shows your squad, who is starting, and anyone you need to replace."
          href="/portal/my-league"
          cta="Connect Fantrax"
        />
      </div>
    );
  }

  if (data.state === "no-team") {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="sr-only md:not-sr-only md:text-4xl md:font-black">My Team</h1>
        <EmptyState
          title="Pick your team"
          body={`We can see ${data.leagueName ?? "your league"}, but not which team is yours yet, or its roster hasn't synced.`}
          href="/portal/my-league"
          cta="Open My League"
        />
      </div>
    );
  }

  const { players, alerts, gameweek, firstKickoffAt, leagueName, teamName } = data;

  return (
    <div className="-mx-4 -mt-6 bg-brand-cream/50 pb-2 sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-2xl sm:pb-0">
      <div className="px-4 pb-1 pt-4">
        <h1 className="sr-only md:not-sr-only md:font-heading md:text-4xl md:font-black md:text-brand-dark">My Team</h1>
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-brand-dark">Gameweek {gameweek}</span>
          {firstKickoffAt ? (
            <>
              {" · first kickoff "}
              <LocalTime iso={firstKickoffAt} />
            </>
          ) : null}
        </p>
        {teamName || leagueName ? (
          <p className="truncate text-sm text-slate-600">{[teamName, leagueName].filter(Boolean).join(" · ")}</p>
        ) : null}
      </div>

      {alerts.length > 0 ? (
        <section aria-labelledby="needs-you" className="mx-4 mt-3 rounded-2xl bg-amber-300 p-3">
          <h2 id="needs-you" className="font-heading text-xl font-bold leading-6 text-brand-dark">
            {alerts.length === 1 ? "1 thing needs you" : `${alerts.length} things need you`}
          </h2>
          <ul className="mt-2 space-y-2">
            {alerts.map((alert) => (
              <li key={alert.playerId}>
                <Link
                  href={alert.href}
                  prefetch={false}
                  className="flex min-h-[52px] items-center gap-2 rounded-xl bg-white px-3 py-2 text-brand-dark"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-5">{alert.title}</span>
                    <span className="block truncate text-[13px] leading-[18px] text-slate-600">{alert.detail}</span>
                  </span>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate-500">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="mx-4 mt-3 rounded-2xl bg-brand-green p-4 text-brand-cream">
          <h2 className="font-heading text-xl font-bold leading-6">All clear for Gameweek {gameweek}</h2>
          <p className="mt-1 text-sm text-brand-creamDark">No injuries, doubts or predicted benchings in your squad.</p>
        </section>
      )}

      <div className="flex h-[60px] items-center justify-between gap-3 px-4">
        <h2 className="font-heading text-xl font-bold leading-6 text-brand-dark">Your squad</h2>
        <Link
          href="/portal/players?tab=waiver"
          prefetch={false}
          className="inline-flex h-11 items-center rounded-full bg-brand-green px-4 text-sm font-semibold text-brand-cream"
        >
          Find pickups
        </Link>
      </div>

      <ul className="border-t border-slate-200 bg-white sm:overflow-hidden sm:rounded-b-2xl">
        {players.map((player) => {
          const pill = statusPill(player);
          return (
            <li key={player.id}>
              <Link
                href={`/portal/players/${player.id}`}
                prefetch={false}
                className="flex h-14 items-center gap-3 border-b border-slate-200 px-4 text-brand-dark active:bg-emerald-50"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${positionBadgeClass(positionLetter(player.position))}`}
                  aria-label={player.position}
                >
                  {positionLetter(player.position)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold leading-[22px]">{player.name}</span>
                  <span className="block truncate text-[13px] leading-[18px] text-slate-600">
                    {fixtureLabel(player)}
                    {player.avgLast5 != null ? ` · avg ${player.avgLast5.toFixed(1)} last 5` : ""}
                  </span>
                </span>
                <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${pill.className}`}>
                  {pill.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="px-4 pb-2 pt-3 text-xs text-slate-500">
        Lineup status comes from RotoWire&apos;s predicted lineups until teams are confirmed. Make changes in Fantrax.
      </p>
    </div>
  );
}
