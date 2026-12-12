"use client";

import Link from "next/link";
import { useDeferredValue, useId, useMemo, useState } from "react";
import type { PositionKey } from "@/lib/portal/gameweekContext";
import type { PlayerListRow, PlayersListData } from "@/lib/portal/playersList";
import { positionBadgeClass } from "@/lib/portal/positionBadge";

type PositionFilter = "ALL" | PositionKey;
type SortKey = "pts" | "avg" | "last5" | "starts";

const FILTERS: Array<[PositionFilter, string]> = [
  ["ALL", "All"],
  ["GK", "GK"],
  ["DEF", "DEF"],
  ["MID", "MID"],
  ["FWD", "FWD"],
];

const SORTS: Array<[SortKey, string]> = [
  ["pts", "Season points"],
  ["avg", "Points per start"],
  ["last5", "Form, last 5"],
  ["starts", "Starts"],
];

const PAGE_SIZE = 50;

function letter(position: PositionKey): string {
  return position === "GK" ? "G" : position.charAt(0);
}

function sortValue(row: PlayerListRow, sort: SortKey): number {
  switch (sort) {
    case "avg":
      // Need a few starts before an average means much.
      return row.starts >= 3 ? (row.avgPerStart ?? -1) : -1;
    case "last5":
      return row.startsLast5 >= 2 ? (row.avgLast5 ?? -1) : -1;
    case "starts":
      return row.starts;
    default:
      return row.seasonPts;
  }
}

function availabilityTag(row: PlayerListRow): { label: string; className: string } | null {
  if (row.chanceOfPlaying === 0) {
    return { label: row.availabilityStatus === "s" ? "SUS" : "INJ", className: "bg-red-100 text-red-900" };
  }
  if (row.chanceOfPlaying != null && row.chanceOfPlaying < 100) {
    return { label: `${row.chanceOfPlaying}%`, className: "bg-amber-200 text-brand-dark" };
  }
  return null;
}

function fmt(value: number | null): string {
  return value == null ? "–" : value.toFixed(1);
}

export default function PlayersListView({ data, fullHref }: { data: PlayersListData; fullHref: string }) {
  const [position, setPosition] = useState<PositionFilter>("ALL");
  const [sort, setSort] = useState<SortKey>("pts");
  const [query, setQuery] = useState("");
  const [freeOnly, setFreeOnly] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);
  const searchId = useId();
  const sortId = useId();

  const rows = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    return data.rows
      .filter((row) => position === "ALL" || row.position === position)
      .filter((row) => !freeOnly || row.owner === "free")
      .filter((row) => !needle || row.name.toLowerCase().includes(needle) || row.club.toLowerCase().includes(needle))
      .sort((a, b) => sortValue(b, sort) - sortValue(a, sort) || b.seasonPts - a.seasonPts);
  }, [data.rows, position, sort, deferredQuery, freeOnly]);

  const shown = rows.slice(0, visible);
  const resetPaging = () => setVisible(PAGE_SIZE);

  return (
    <div className="-mx-4 -mt-6 bg-brand-cream/50 pb-2 sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-2xl sm:pb-0">
      <div className="px-4 pt-4">
        <h1 className="sr-only md:not-sr-only md:font-heading md:text-4xl md:font-black md:text-brand-dark">Players</h1>
        <label htmlFor={searchId} className="sr-only">
          Search players or clubs
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetPaging();
          }}
          placeholder="Search players or clubs"
          className="h-12 w-full rounded-xl border border-brand-creamDark bg-white px-3 text-base text-brand-dark placeholder:text-slate-500"
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>

      <div className="flex gap-2 px-4 py-3" role="group" aria-label="Position">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={position === key}
            onClick={() => {
              setPosition(key);
              resetPaging();
            }}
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
            resetPaging();
          }}
          className="h-11 rounded-xl border border-brand-creamDark bg-white px-3 text-[15px] font-semibold text-brand-dark"
        >
          {SORTS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {data.leagueKnown ? (
          <label className="flex h-11 items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={freeOnly}
              onChange={(event) => {
                setFreeOnly(event.target.checked);
                resetPaging();
              }}
              className="h-5 w-5 accent-brand-green"
            />
            Free agents only
          </label>
        ) : null}
      </div>

      <div className="grid grid-cols-[1fr_2.75rem_3rem_3.25rem] items-center gap-1 border-t border-slate-200 bg-brand-cream/60 px-4 py-2 text-xs font-semibold text-slate-600">
        <span>Player</span>
        <span className="text-right">Pts</span>
        <span className="text-right">{sort === "last5" ? "L5" : "Avg"}</span>
        <span className="text-right">Starts</span>
      </div>

      {shown.length === 0 ? (
        <p className="border-t border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-600">No players match.</p>
      ) : (
        <ul className="border-t border-slate-200 bg-white sm:overflow-hidden sm:rounded-b-2xl">
          {shown.map((row) => {
            const tag = availabilityTag(row);
            return (
              <li key={row.id}>
                <Link
                  href={`/portal/players/${row.id}`}
                  prefetch={false}
                  className="grid h-14 grid-cols-[1fr_2.75rem_3rem_3.25rem] items-center gap-1 border-b border-slate-200 px-4 text-brand-dark active:bg-emerald-50"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${positionBadgeClass(letter(row.position))}`}
                      aria-label={row.position}
                    >
                      {letter(row.position)}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[15px] font-semibold leading-5">{row.name}</span>
                        {tag ? (
                          <span className={`shrink-0 rounded px-1 text-[10px] font-bold leading-4 ${tag.className}`}>{tag.label}</span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs leading-4 text-slate-600">
                        {row.club}
                        {row.owner === "mine" ? " · yours" : row.owner === "free" ? " · free" : ""}
                      </span>
                    </span>
                  </span>
                  <span className="text-right text-[15px] font-semibold tabular-nums">{row.seasonPts.toFixed(0)}</span>
                  <span className="text-right text-[15px] tabular-nums">{fmt(sort === "last5" ? row.avgLast5 : row.avgPerStart)}</span>
                  <span className="text-right text-[15px] tabular-nums">{row.starts}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {rows.length > visible ? (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setVisible((count) => count + PAGE_SIZE)}
            className="h-12 w-full rounded-xl border border-brand-creamDark bg-white text-base font-semibold text-brand-dark"
          >
            Show {Math.min(PAGE_SIZE, rows.length - visible)} more
          </button>
        </div>
      ) : null}

      <p className="px-4 pb-2 pt-3 text-xs text-slate-500">
        {data.season} season. Avg is points per start.{" "}
        <Link href={fullHref} prefetch={false} className="underline">
          Full table with every stat, other seasons and the watchlist
        </Link>
      </p>
    </div>
  );
}
