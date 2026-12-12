"use client";

import Link from "next/link";
import LocalTime from "@/app/portal/my-team/LocalTime";
import type { FixtureEase } from "@/lib/portal/gameweekContext";
import type { PlayerCardData } from "@/lib/portal/playerCard";
import { startSitHref } from "@/lib/portal/phoneLinks";
import { positionBadgeClass } from "@/lib/portal/positionBadge";
import { scoreColor } from "@/lib/portal/scoreColor";
import { useWatchlist } from "@/lib/portal/useWatchlist";

const EASE_CLASS: Record<FixtureEase, string> = {
  Easy: "bg-emerald-100 text-emerald-900",
  Even: "bg-slate-100 text-slate-700",
  Tough: "bg-red-100 text-red-900",
};

function letter(position: PlayerCardData["position"]): string {
  return position === "GK" ? "G" : position.charAt(0);
}

function statusLine(data: PlayerCardData): { text: string; tone: "good" | "warn" | "bad" | "neutral" } {
  const chance = data.chanceOfPlaying;
  if (chance === 0) {
    const label = data.availabilityStatus === "s" ? "Suspended" : data.availabilityStatus === "i" ? "Injured" : "Unavailable";
    return { text: label, tone: "bad" };
  }
  const doubt = chance != null && chance < 100 ? `${chance}% chance of playing · ` : "";
  switch (data.thisWeek.lineupStatus) {
    case "starts":
      return { text: `${doubt}${data.thisWeek.lineupConfirmed ? "Starting" : "Predicted to start"}`, tone: doubt ? "warn" : "good" };
    case "bench":
      return { text: `${doubt}${data.thisWeek.lineupConfirmed ? "On the bench" : "Predicted on the bench"}`, tone: "warn" };
    case "out":
      return { text: "Listed out", tone: "bad" };
    case "no-match":
      return { text: `No match in Gameweek ${data.thisWeek.gameweek}`, tone: "neutral" };
    default:
      return { text: `${doubt}Lineup not out yet`, tone: doubt ? "warn" : "neutral" };
  }
}

const TONE_CLASS = {
  good: "bg-emerald-100 text-emerald-950",
  warn: "bg-amber-200 text-brand-dark",
  bad: "bg-red-100 text-red-950",
  neutral: "bg-white text-brand-dark",
};

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-white px-2 py-3 text-center">
      <div className="font-heading text-2xl font-bold leading-7 text-brand-dark">{value}</div>
      <div className="mt-0.5 text-xs leading-4 text-slate-600">{label}</div>
    </div>
  );
}

function ownedLabel(value: string | null): string {
  const numeric = value ? Number.parseFloat(value.replace("%", "")) : Number.NaN;
  return Number.isFinite(numeric) ? `${Math.round(numeric)}%` : "–";
}

function fmt(value: number | null, digits = 1): string {
  return value == null ? "–" : value.toFixed(digits);
}

export default function PlayerCardView({ data, fullHref }: { data: PlayerCardData; fullHref: string }) {
  const { watchlistedIds, toggleWatchlist, watchlistError } = useWatchlist(data.watchlisted ? [data.id] : []);
  const watched = watchlistedIds.has(data.id);
  const status = statusLine(data);
  const maxRecent = Math.max(10, ...data.recent.map((r) => r.points));

  return (
    <div className="-mx-4 -mt-6 bg-brand-cream/50 px-4 pb-4 pt-4 sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-2xl">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${positionBadgeClass(letter(data.position))}`}
          aria-label={data.position}
        >
          {letter(data.position)}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-[28px] font-bold leading-8 text-brand-dark">{data.name}</h1>
          <p className="text-sm text-slate-600">
            {data.clubName}
            {data.leagueStatus ? (
              <>
                {" · "}
                <span className="font-semibold text-brand-dark">
                  {data.leagueStatus.kind === "mine"
                    ? "On your team"
                    : data.leagueStatus.kind === "owned"
                      ? `Owned by ${data.leagueStatus.teamName}`
                      : "Free agent"}
                </span>
              </>
            ) : null}
          </p>
        </div>
      </div>

      <div className={`mt-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold leading-5 ${TONE_CLASS[status.tone]}`}>
        {status.text}
        {data.thisWeek.opponent ? (
          <span className="font-normal">
            {" · "}v {data.thisWeek.opponent} ({data.thisWeek.isHome ? "H" : "A"})
            {data.thisWeek.kickoffAt ? (
              <>
                {" · "}
                <LocalTime iso={data.thisWeek.kickoffAt} />
              </>
            ) : null}
          </span>
        ) : null}
        {data.news ? <p className="mt-1 text-sm font-normal leading-5">&ldquo;{data.news}&rdquo;</p> : null}
        {data.newsLink ? (
          <a href={data.newsLink} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm font-semibold underline">
            More on this
          </a>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        <Tile value={fmt(data.avgPerStart)} label="Avg pts" />
        <Tile value={fmt(data.avgGhostPerStart)} label="Ghost pts" />
        <Tile value={String(data.starts)} label="Starts" />
        <Tile value={ownedLabel(data.ownershipPct)} label="Owned" />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">
        Per start, {data.season} season{data.avgLast5 != null ? ` · last 5 starts avg ${data.avgLast5.toFixed(1)}` : ""}
      </p>

      <h2 className="mt-5 font-heading text-xl font-bold leading-6 text-brand-dark">Last 5 gameweeks</h2>
      {data.recent.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No appearances yet this season.</p>
      ) : (
        <ol className="mt-2 flex h-36 items-end gap-2 rounded-xl bg-white px-3 pb-2 pt-3">
          {data.recent.map((game) => (
            <li key={game.gameweek} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-sm font-bold text-brand-dark">{game.points.toFixed(0)}</span>
              <span
                className="w-full max-w-10 rounded-t-md"
                style={{
                  height: `${Math.max(4, (Math.max(game.points, 0) / maxRecent) * 72)}px`,
                  backgroundColor: scoreColor(game.points),
                }}
                aria-hidden="true"
              />
              <span className="text-xs text-slate-600">
                GW{game.gameweek}
                {game.started ? "" : " (sub)"}
              </span>
            </li>
          ))}
        </ol>
      )}

      <h2 className="mt-5 font-heading text-xl font-bold leading-6 text-brand-dark">Next 3 fixtures</h2>
      {data.upcoming.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No more fixtures scheduled.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200 overflow-hidden rounded-xl bg-white">
          {data.upcoming.map((fixture) => (
            <li key={`${fixture.gameweek}-${fixture.opponent}`} className="flex h-12 items-center gap-3 px-3">
              <span className="w-12 text-xs text-slate-600">GW{fixture.gameweek}</span>
              <span className="flex-1 text-[15px] font-semibold text-brand-dark">
                {fixture.opponent} ({fixture.isHome ? "H" : "A"})
              </span>
              {fixture.ease ? (
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${EASE_CLASS[fixture.ease]}`}>{fixture.ease}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2">
        {data.leagueStatus?.kind === "mine" ? (
          <Link
            href={startSitHref(data.id)}
            prefetch={false}
            className="flex h-12 items-center justify-center rounded-xl bg-brand-green text-base font-semibold text-brand-cream"
          >
            Start or sit?
          </Link>
        ) : (
          <Link
            href="/portal/compare"
            prefetch={false}
            className="flex h-12 items-center justify-center rounded-xl bg-brand-green text-base font-semibold text-brand-cream"
          >
            Compare
          </Link>
        )}
        <button
          type="button"
          onClick={() => toggleWatchlist(data.id)}
          aria-pressed={watched}
          className="flex h-12 items-center justify-center rounded-xl border border-brand-creamDark bg-white text-base font-semibold text-brand-dark"
        >
          {watched ? "On your watchlist" : "Add to watchlist"}
        </button>
      </div>
      {watchlistError ? <p className="mt-2 text-sm text-red-700">{watchlistError}</p> : null}

      <Link
        href={fullHref}
        prefetch={false}
        className="mt-2 flex h-12 items-center justify-center rounded-xl text-base font-semibold text-brand-green underline"
      >
        Full stats, charts and every gameweek
      </Link>
    </div>
  );
}
