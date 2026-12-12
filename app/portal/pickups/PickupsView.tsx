"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import type { PositionKey } from "@/lib/portal/gameweekContext";
import type { Pickup, PickupsData } from "@/lib/portal/pickups";
import { positionBadgeClass } from "@/lib/portal/positionBadge";
import { useWatchlist } from "@/lib/portal/useWatchlist";

type PositionFilter = "ALL" | PositionKey;
type SortKey = "last5" | "last10" | "season";

const FILTERS: Array<[PositionFilter, string]> = [
  ["ALL", "All"],
  ["GK", "GK"],
  ["DEF", "DEF"],
  ["MID", "MID"],
  ["FWD", "FWD"],
];

const SORTS: Array<[SortKey, string]> = [
  ["last5", "Best by form, last 5"],
  ["last10", "Best by form, last 10"],
  ["season", "Most points this season"],
];

const PAGE_SIZE = 25;
// A player needs this many starts in the window before his average counts
// as form, so one lucky start doesn't top the list.
const MIN_STARTS: Record<Exclude<SortKey, "season">, number> = { last5: 2, last10: 3 };

function letter(position: PositionKey): string {
  return position === "GK" ? "G" : position.charAt(0);
}

function sortValue(pickup: Pickup, sort: SortKey): { qualified: boolean; value: number } {
  if (sort === "season") return { qualified: true, value: pickup.seasonPts };
  const avg = sort === "last5" ? pickup.avgLast5 : pickup.avgLast10;
  const starts = sort === "last5" ? pickup.startsLast5 : pickup.startsLast10;
  return { qualified: avg != null && starts >= MIN_STARTS[sort], value: avg ?? -1 };
}

function formLine(pickup: Pickup, sort: SortKey): string {
  if (sort === "season") return `${pickup.seasonPts.toFixed(0)} pts in ${pickup.seasonStarts} starts`;
  const avg = sort === "last5" ? pickup.avgLast5 : pickup.avgLast10;
  const starts = sort === "last5" ? pickup.startsLast5 : pickup.startsLast10;
  const window = sort === "last5" ? "last 5" : "last 10";
  if (avg == null || starts === 0) return `No starts in the ${window}`;
  return `Avg ${avg.toFixed(1)} ${window}${starts < MIN_STARTS[sort] ? ` (${starts} start${starts === 1 ? "" : "s"})` : ""}`;
}

function fixtureLine(pickup: Pickup, teamCount: number): string {
  if (!pickup.opponent) return "no match";
  const base = `v ${pickup.opponent} (${pickup.isHome ? "H" : "A"})`;
  if (pickup.opponentRank == null || teamCount < 10) return base;
  if (pickup.opponentRank > teamCount - 5) return `${base}, good matchup`;
  if (pickup.opponentRank <= 5) return `${base}, tough matchup`;
  return base;
}

function statusPill(pickup: Pickup): { label: string; className: string } | null {
  const chance = pickup.chanceOfPlaying;
  if (chance === 0) {
    const label = pickup.availabilityStatus === "s" ? "Suspended" : "Injured";
    return { label, className: "bg-red-100 text-red-900" };
  }
  if (chance != null && chance < 100) return { label: `Doubt ${chance}%`, className: "bg-amber-300 text-brand-dark" };
  switch (pickup.lineupStatus) {
    case "starts":
      return { label: pickup.lineupConfirmed ? "Starting" : "Starts", className: "bg-emerald-100 text-emerald-900" };
    case "bench":
      return { label: "Bench", className: "bg-amber-100 text-amber-950" };
    case "out":
      return { label: "Out", className: "bg-red-100 text-red-900" };
    case "no-match":
      return { label: "No match", className: "bg-slate-200 text-slate-800" };
    default:
      return null;
  }
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.8z" />
    </svg>
  );
}

export default function PickupsView({ data, initialPosition }: { data: PickupsData; initialPosition: PositionFilter }) {
  const [position, setPosition] = useState<PositionFilter>(initialPosition);
  const [sort, setSort] = useState<SortKey>("last5");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const { watchlistedIds, toggleWatchlist, watchlistError } = useWatchlist(data.watchlistedIds, data.watchlistOrderById);
  const sortId = useId();

  const ranked = useMemo(() => {
    return data.pickups
      .filter((p) => position === "ALL" || p.position === position)
      .filter((p) => showUnavailable || p.chanceOfPlaying !== 0)
      .map((p) => ({ pickup: p, ...sortValue(p, sort) }))
      .sort((a, b) => Number(b.qualified) - Number(a.qualified) || b.value - a.value || b.pickup.seasonPts - a.pickup.seasonPts)
      .map((entry) => entry.pickup);
  }, [data.pickups, position, sort, showUnavailable]);

  const shown = ranked.slice(0, visible);

  const choosePosition = (next: PositionFilter) => {
    setPosition(next);
    setVisible(PAGE_SIZE);
    // Keep the filter in the address so Back and sharing land on it.
    const url = new URL(window.location.href);
    if (next === "ALL") url.searchParams.delete("pos");
    else url.searchParams.set("pos", next);
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <div className="-mx-4 -mt-6 bg-brand-cream/50 pb-2 sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-2xl sm:pb-0">
      <div className="px-4 pt-4">
        <h1 className="sr-only md:not-sr-only md:font-heading md:text-4xl md:font-black md:text-brand-dark">Pickups</h1>
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-brand-dark">
            {data.leagueKnown ? `Free in ${data.leagueName ?? "your league"}` : "Low-owned players"}
          </span>
          {` · for Gameweek ${data.gameweek}`}
        </p>
      </div>

      {!data.leagueKnown ? (
        <div className="mx-4 mt-3 rounded-2xl bg-white p-3 text-sm text-slate-700">
          We can&apos;t see your league&apos;s rosters yet, so this lists players owned in 50% of Fantrax leagues or fewer.{" "}
          <Link href="/portal/my-league" prefetch={false} className="font-semibold text-brand-green underline">
            Connect your league
          </Link>{" "}
          to see who is actually free.
        </div>
      ) : null}

      <div className="flex gap-2 px-4 py-3" role="group" aria-label="Position">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={position === key}
            onClick={() => choosePosition(key)}
            className={`h-11 min-w-0 flex-1 rounded-full border text-sm font-semibold ${
              position === key
                ? "border-brand-green bg-brand-green text-brand-cream"
                : "border-brand-creamDark bg-white text-brand-dark"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3">
        <label htmlFor={sortId} className="sr-only">
          Sort by
        </label>
        <select
          id={sortId}
          value={sort}
          onChange={(event) => {
            setSort(event.target.value as SortKey);
            setVisible(PAGE_SIZE);
          }}
          className="h-11 rounded-xl border border-brand-creamDark bg-white px-3 text-[15px] font-semibold text-brand-dark"
        >
          {SORTS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <label className="flex h-11 items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={showUnavailable}
            onChange={(event) => setShowUnavailable(event.target.checked)}
            className="h-5 w-5 accent-brand-green"
          />
          Show injured
        </label>
      </div>

      {watchlistError ? <p className="px-4 pb-2 text-sm text-red-700">{watchlistError}</p> : null}

      {shown.length === 0 ? (
        <p className="border-t border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600">
          No free players match this filter.
        </p>
      ) : (
        <ol className="border-t border-slate-200 bg-white sm:overflow-hidden sm:rounded-b-2xl">
          {shown.map((pickup, index) => {
            const pill = statusPill(pickup);
            const watched = watchlistedIds.has(pickup.id);
            return (
              <li key={pickup.id} className="flex h-[68px] items-center border-b border-slate-200 pl-4 pr-1">
                <Link
                  href={`/portal/players/${pickup.id}`}
                  prefetch={false}
                  className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-brand-dark active:bg-emerald-50"
                >
                  <span className="w-6 shrink-0 font-heading text-xl font-bold leading-[22px]">{index + 1}</span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${positionBadgeClass(letter(pickup.position))}`}
                    aria-label={pickup.position}
                  >
                    {letter(pickup.position)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-base font-semibold leading-[22px]">{pickup.name}</span>
                      {pill ? (
                        <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${pill.className}`}>
                          {pill.label}
                        </span>
                      ) : null}
                    </span>
                    <span className="block truncate text-[13px] leading-[18px] text-slate-600">
                      {formLine(pickup, sort)} · {fixtureLine(pickup, data.difficultyTeamCount)}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleWatchlist(pickup.id)}
                  aria-pressed={watched}
                  aria-label={watched ? `Remove ${pickup.name} from watchlist` : `Add ${pickup.name} to watchlist`}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center ${watched ? "text-amber-500" : "text-slate-500"}`}
                >
                  <StarIcon filled={watched} />
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {ranked.length > visible ? (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
            className="h-12 w-full rounded-xl border border-brand-creamDark bg-white text-base font-semibold text-brand-dark"
          >
            Show {Math.min(PAGE_SIZE, ranked.length - visible)} more
          </button>
        </div>
      ) : null}

      <p className="px-4 pb-2 pt-3 text-xs text-slate-500">
        Form is points per start. Players need {MIN_STARTS.last5} starts in the last 5 (or {MIN_STARTS.last10} in the last
        10) to rank by form. Make claims in Fantrax.
      </p>
    </div>
  );
}
