import type { MyTeamPlayer, MyTeamPosition } from "@/lib/portal/myTeam";

// A simple, explainable start/sit call. Each player gets a rough points
// estimate from three things people already check by hand:
//   form      – average per start, last 5 blended with the season
//   matchup   – how many points this week's opponent gives up to the position
//   minutes   – will he play: lineup prediction and injury chance
// The verdict names the factors that decided it, so the call can be argued with.

export type StartSitInputs = Pick<
  MyTeamPlayer,
  | "name"
  | "position"
  | "opponent"
  | "isHome"
  | "lineupStatus"
  | "lineupConfirmed"
  | "chanceOfPlaying"
  | "avgLast5"
  | "startsLast5"
  | "avgSeason"
  | "opponentDifficulty"
>;

export type MatchupLabel = "Plenty" | "About average" | "Few" | "Unknown";

export type PlayerEstimate = {
  form: number | null;
  matchupRatio: number | null;
  matchup: MatchupLabel;
  playChance: number;
  points: number;
};

export type Verdict = {
  winner: "a" | "b" | null;
  headline: string;
  reason: string;
  close: boolean;
};

const MATCHUP_WEIGHT = 0.5; // how hard the opponent moves the estimate
const MATCHUP_CLAMP: [number, number] = [0.8, 1.2];
const HOME_BOOST = 1.03;
const AWAY_DAMP = 0.97;
const CLOSE_CALL = 0.1; // within 10% reads as a toss-up

export function formFor(player: StartSitInputs): number | null {
  const { avgLast5, avgSeason, startsLast5 } = player;
  if (avgLast5 == null) return avgSeason;
  if (avgSeason == null) return avgLast5;
  // Lean on recent form, more so when it's built on several starts.
  const recentWeight = startsLast5 != null && startsLast5 >= 3 ? 0.6 : 0.4;
  return avgLast5 * recentWeight + avgSeason * (1 - recentWeight);
}

export function matchupFor(
  player: StartSitInputs,
  leagueAvgConceded: Record<MyTeamPosition, number | null>
): { ratio: number | null; label: MatchupLabel } {
  const conceded = player.opponentDifficulty?.avgConceded;
  const leagueAvg = leagueAvgConceded[player.position];
  if (conceded == null || leagueAvg == null || leagueAvg <= 0) return { ratio: null, label: "Unknown" };
  const ratio = conceded / leagueAvg;
  const label: MatchupLabel = ratio >= 1.1 ? "Plenty" : ratio <= 0.9 ? "Few" : "About average";
  return { ratio, label };
}

export function playChanceFor(player: StartSitInputs): number {
  if (player.lineupStatus === "no-match" || player.lineupStatus === "out") return 0;
  const injury = player.chanceOfPlaying == null ? 1 : player.chanceOfPlaying / 100;
  if (injury === 0) return 0;

  let lineup: number;
  switch (player.lineupStatus) {
    case "starts":
      lineup = player.lineupConfirmed ? 1 : 0.9;
      break;
    case "bench":
      lineup = player.lineupConfirmed ? 0.2 : 0.35;
      break;
    default:
      lineup = 0.8;
  }
  return Math.min(injury, lineup);
}

export function estimate(
  player: StartSitInputs,
  leagueAvgConceded: Record<MyTeamPosition, number | null>
): PlayerEstimate {
  const form = formFor(player);
  const { ratio, label } = matchupFor(player, leagueAvgConceded);
  const playChance = playChanceFor(player);

  const matchupFactor =
    ratio == null ? 1 : Math.min(MATCHUP_CLAMP[1], Math.max(MATCHUP_CLAMP[0], 1 + (ratio - 1) * MATCHUP_WEIGHT));
  const venue = player.isHome == null ? 1 : player.isHome ? HOME_BOOST : AWAY_DAMP;
  const points = (form ?? 0) * matchupFactor * venue * playChance;

  return { form, matchupRatio: ratio, matchup: label, playChance, points };
}

function joinReasons(reasons: string[]): string {
  if (reasons.length === 0) return "";
  if (reasons.length === 1) return `${reasons[0]}.`;
  return `${reasons[0]}, and ${reasons[1]}.`;
}

function minutesReason(player: StartSitInputs, other: StartSitInputs): string | null {
  if (other.lineupStatus === "no-match") return `${other.name} has no match this gameweek`;
  if (other.lineupStatus === "out" || other.chanceOfPlaying === 0) return `${other.name} is not expected to play`;
  if (other.chanceOfPlaying != null && other.chanceOfPlaying < 100) return `${other.name} is a doubt`;
  if (other.lineupStatus === "bench") return `${other.name} is ${other.lineupConfirmed ? "on the bench" : "predicted on the bench"}`;
  if (player.lineupStatus === "starts") return `${player.name} is ${player.lineupConfirmed ? "confirmed to start" : "predicted to start"}`;
  return null;
}

export function decide(
  a: StartSitInputs,
  b: StartSitInputs,
  leagueAvgConceded: Record<MyTeamPosition, number | null>
): { estimateA: PlayerEstimate; estimateB: PlayerEstimate; verdict: Verdict } {
  const estimateA = estimate(a, leagueAvgConceded);
  const estimateB = estimate(b, leagueAvgConceded);

  if (estimateA.points <= 0 && estimateB.points <= 0) {
    return {
      estimateA,
      estimateB,
      verdict: {
        winner: null,
        headline: "Neither looks likely to play",
        reason: "Look for a replacement in Pickups.",
        close: false,
      },
    };
  }

  const aWins = estimateA.points >= estimateB.points;
  const [winner, loser, we, le] = aWins ? [a, b, estimateA, estimateB] : [b, a, estimateB, estimateA];
  const margin = (we.points - le.points) / we.points;
  const close = margin < CLOSE_CALL;

  const reasons: string[] = [];
  if (we.playChance - le.playChance >= 0.25) {
    const reason = minutesReason(winner, loser);
    if (reason) reasons.push(reason);
  }
  if (we.matchupRatio != null && le.matchupRatio != null && we.matchupRatio - le.matchupRatio >= 0.1) {
    reasons.push(`${winner.name} has the better matchup`);
  }
  if (we.form != null && le.form != null && we.form - le.form >= 1) {
    reasons.push(`${winner.name} is in better form`);
  }
  if (reasons.length === 0 && winner.isHome && loser.isHome === false) {
    reasons.push(`${winner.name} is at home`);
  }

  const reason = close
    ? `Too close to call on the numbers${reasons.length ? `. ${joinReasons(reasons.slice(0, 2))}` : "."} Go with your gut.`
    : joinReasons(reasons.slice(0, 2)) || "Higher points estimate this week.";

  return {
    estimateA,
    estimateB,
    verdict: {
      winner: aWins ? "a" : "b",
      headline: close ? `Toss-up, lean ${winner.name}` : `Start ${winner.name}`,
      reason,
      close,
    },
  };
}

// The pair to show when the user arrives without choosing: the player they
// asked about plus his closest teammate at the position, or else the closest
// call in their squad.
export function defaultPair<T extends StartSitInputs & { id: string }>(
  players: T[],
  leagueAvgConceded: Record<MyTeamPosition, number | null>,
  requestedA?: string | null,
  requestedB?: string | null
): [string, string] | null {
  if (players.length < 2) return null;
  const byId = new Map(players.map((p) => [p.id, p]));
  const points = new Map(players.map((p) => [p.id, estimate(p, leagueAvgConceded).points]));

  const a = requestedA ? byId.get(requestedA) : undefined;
  const b = requestedB ? byId.get(requestedB) : undefined;
  if (a && b && a.id !== b.id) return [a.id, b.id];

  if (a) {
    const sameSpot = players
      .filter((p) => p.id !== a.id && p.position === a.position)
      .sort((x, y) => (points.get(y.id) ?? 0) - (points.get(x.id) ?? 0));
    const partner = sameSpot[0] ?? players.find((p) => p.id !== a.id)!;
    return [a.id, partner.id];
  }

  let best: { pair: [string, string]; gap: number } | null = null;
  for (const position of ["FWD", "MID", "DEF", "GK"] as const) {
    const group = players
      .filter((p) => p.position === position && (points.get(p.id) ?? 0) > 0)
      .sort((x, y) => (points.get(y.id) ?? 0) - (points.get(x.id) ?? 0));
    for (let i = 0; i + 1 < group.length; i += 1) {
      const gap = (points.get(group[i].id) ?? 0) - (points.get(group[i + 1].id) ?? 0);
      if (!best || gap < best.gap) best = { pair: [group[i].id, group[i + 1].id], gap };
    }
  }
  return best?.pair ?? [players[0].id, players[1].id];
}
