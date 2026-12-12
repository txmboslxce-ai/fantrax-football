"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import type { MyTeamPlayer, MyTeamPosition } from "@/lib/portal/myTeam";
import { pickupsHref } from "@/lib/portal/phoneLinks";
import { positionBadgeClass } from "@/lib/portal/positionBadge";
import { decide, type PlayerEstimate } from "@/lib/portal/startSit";

const POSITION_PLURAL: Record<MyTeamPosition, string> = {
  GK: "keepers",
  DEF: "defenders",
  MID: "midfielders",
  FWD: "forwards",
};

const POSITION_GROUPS: Array<[MyTeamPosition, string]> = [
  ["GK", "Goalkeepers"],
  ["DEF", "Defenders"],
  ["MID", "Midfielders"],
  ["FWD", "Forwards"],
];

function letter(position: MyTeamPosition): string {
  return position === "GK" ? "G" : position.charAt(0);
}

function fixtureLabel(player: MyTeamPlayer): string {
  if (!player.opponent) return "No match this gameweek";
  return `v ${player.opponent} (${player.isHome ? "H" : "A"})`;
}

function matchupText(player: MyTeamPlayer, estimate: PlayerEstimate): string {
  const group = POSITION_PLURAL[player.position];
  switch (estimate.matchup) {
    case "Plenty":
      return `Plenty to ${group}`;
    case "Few":
      return `Few points to ${group}`;
    case "About average":
      return `About average to ${group}`;
    default:
      return player.opponent ? "Not enough data yet" : "No match";
  }
}

function lineupText(player: MyTeamPlayer): string {
  const chance = player.chanceOfPlaying;
  if (chance === 0) {
    return player.availabilityStatus === "s" ? "Suspended" : player.availabilityStatus === "i" ? "Injured" : "Unavailable";
  }
  const doubt = chance != null && chance < 100 ? ` · ${chance}% fit` : "";
  switch (player.lineupStatus) {
    case "starts":
      return (player.lineupConfirmed ? "Starting" : "Starts") + doubt;
    case "bench":
      return "On the bench" + doubt;
    case "out":
      return "Listed out";
    case "no-match":
      return "No match";
    default:
      return "Not out yet" + doubt;
  }
}

function formText(player: MyTeamPlayer): string {
  if (player.avgLast5 == null) return player.avgSeason != null ? `${player.avgSeason.toFixed(1)} season` : "No starts yet";
  return player.avgLast5.toFixed(1);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs leading-4 text-slate-600">{label}</div>
      <div className="text-[15px] font-semibold leading-[22px]">{value}</div>
    </div>
  );
}

function PlayerCard({ player, estimate, picked }: { player: MyTeamPlayer; estimate: PlayerEstimate; picked: boolean }) {
  return (
    <Link
      href={`/portal/players/${player.id}`}
      prefetch={false}
      className={`flex min-w-0 flex-1 flex-col gap-2 rounded-2xl bg-white p-3 text-brand-dark ${
        picked ? "border-2 border-brand-green" : "border border-brand-creamDark"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${positionBadgeClass(letter(player.position))}`}
          aria-label={player.position}
        >
          {letter(player.position)}
        </span>
        <span className="min-w-0 truncate font-heading text-xl font-bold leading-[22px]">{player.name}</span>
      </span>
      <span className="text-[13px] leading-[18px] text-slate-600">{fixtureLabel(player)}</span>
      <Stat label="Average, last 5" value={formText(player)} />
      <Stat label="Opponent gives up" value={matchupText(player, estimate)} />
      <Stat label="Predicted lineup" value={lineupText(player)} />
    </Link>
  );
}

function PlayerSelect({
  label,
  value,
  exclude,
  players,
  onChange,
}: {
  label: string;
  value: string;
  exclude: string;
  players: MyTeamPlayer[];
  onChange: (id: string) => void;
}) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-xl border border-brand-creamDark bg-white px-3 text-base font-semibold text-brand-dark"
      >
        {POSITION_GROUPS.map(([position, groupLabel]) => {
          const group = players.filter((p) => p.position === position);
          if (group.length === 0) return null;
          return (
            <optgroup key={position} label={groupLabel}>
              {group.map((p) => (
                <option key={p.id} value={p.id} disabled={p.id === exclude}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </div>
  );
}

export default function StartSitView({
  players,
  initialPair,
  gameweek,
  leagueAvgConceded,
  fantraxHref,
}: {
  players: MyTeamPlayer[];
  initialPair: [string, string];
  gameweek: number;
  leagueAvgConceded: Record<MyTeamPosition, number | null>;
  fantraxHref: string;
}) {
  const [aId, setAId] = useState(initialPair[0]);
  const [bId, setBId] = useState(initialPair[1]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const a = byId.get(aId) ?? players[0];
  const b = byId.get(bId) ?? players[1];

  const { estimateA, estimateB, verdict } = decide(a, b, leagueAvgConceded);
  const crossPosition = a.position !== b.position;

  return (
    <div className="-mx-4 -mt-6 bg-brand-cream/50 px-4 pb-4 pt-4 sm:mx-auto sm:mt-0 sm:max-w-xl sm:rounded-2xl">
      <h1 className="sr-only md:not-sr-only md:font-heading md:text-4xl md:font-black md:text-brand-dark">Who do I start?</h1>
      <p className="text-sm text-slate-600">
        <span className="font-semibold text-brand-dark">Gameweek {gameweek}</span> · tap a player for the full profile
      </p>

      <div className="mt-3 flex gap-3">
        <PlayerCard player={a} estimate={estimateA} picked={verdict.winner === "a"} />
        <PlayerCard player={b} estimate={estimateB} picked={verdict.winner === "b"} />
      </div>

      <section
        aria-live="polite"
        className={`mt-3 rounded-2xl p-4 ${verdict.close ? "bg-brand-dark text-brand-cream" : "bg-brand-green text-brand-cream"}`}
      >
        <h2 className="font-heading text-[28px] font-bold leading-8">{verdict.headline}</h2>
        <p className="mt-1 text-sm leading-5 text-brand-creamDark">{verdict.reason}</p>
        {verdict.winner ? (
          <p className="mt-2 text-xs leading-4 text-brand-creamDark/80">
            Rough estimate: {a.name} {estimateA.points.toFixed(1)} pts, {b.name} {estimateB.points.toFixed(1)} pts
          </p>
        ) : null}
        {crossPosition ? (
          <p className="mt-2 text-xs leading-4 text-brand-creamDark/80">
            Different positions: check the swap still fits your formation.
          </p>
        ) : null}
      </section>

      {verdict.winner ? (
        <a
          href={fantraxHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex h-12 items-center justify-center rounded-xl bg-amber-300 text-base font-semibold text-brand-dark"
        >
          Set your lineup in Fantrax
        </a>
      ) : (
        <Link
          href={pickupsHref(a.position)}
          prefetch={false}
          className="mt-3 flex h-12 items-center justify-center rounded-xl bg-amber-300 text-base font-semibold text-brand-dark"
        >
          Find a replacement
        </Link>
      )}

      <h2 className="mt-5 text-[13px] font-semibold uppercase leading-[18px] tracking-[0.06em] text-slate-600">
        Compare someone else
      </h2>
      <div className="mt-2 flex gap-3">
        <PlayerSelect label="First player" value={a.id} exclude={b.id} players={players} onChange={setAId} />
        <PlayerSelect label="Second player" value={b.id} exclude={a.id} players={players} onChange={setBId} />
      </div>

      <p className="mt-4 text-xs leading-4 text-slate-500">
        The estimate blends recent and season points per start, how many points the opponent gives up to the position,
        home or away, and the chance of playing from predicted lineups and injury news. It&apos;s a guide, not a guarantee.
      </p>
    </div>
  );
}
