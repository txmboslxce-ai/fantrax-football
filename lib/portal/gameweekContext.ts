import type { SupabaseClient } from "@supabase/supabase-js";
import { FIXTURES_SEASON } from "@/lib/season/fixtures";

// Shared by the phone pages (My Team, Pickups, Start/Sit): which gameweek is
// next, who plays whom, what the lineups say, and how many points each club
// gives up to each position.

export type PositionKey = "GK" | "DEF" | "MID" | "FWD";

// What the predicted (or confirmed) lineups say about a player this gameweek.
// "unknown" means lineups for their match haven't been published yet;
// "no-match" means their club doesn't play this gameweek at all.
export type LineupStatus = "starts" | "bench" | "out" | "unknown" | "no-match";

export type FixtureRow = {
  home_team: string;
  away_team: string;
  kickoff_at: string | null;
};

type LineupRow = {
  player_id: string;
  is_starter: boolean;
  status: "predicted" | "confirmed";
  injury_status: string | null;
  players: { team: string } | Array<{ team: string }> | null;
};

export type PlayerLineup = {
  isStarter: boolean;
  confirmed: boolean;
  injuryStatus: string | null;
};

export type GameweekContext = {
  gameweek: number;
  fixtures: FixtureRow[];
  firstKickoffAt: string | null;
  lineupByPlayer: Map<string, PlayerLineup>;
  // Clubs with any lineup published this gameweek, and whether it's confirmed.
  clubLineupStatus: Map<string, "predicted" | "confirmed">;
};

export type MatchInfo = {
  opponent: string | null;
  isHome: boolean | null;
  kickoffAt: string | null;
  lineupStatus: LineupStatus;
  lineupConfirmed: boolean;
};

export type Difficulty = {
  // 1 = gives up the fewest points to this position, higher = gives up more.
  rank: number;
  avgConceded: number;
};

export type FixtureDifficulty = {
  byTeamAndPosition: Map<string, Difficulty>;
  leagueAvgByPosition: Record<PositionKey, number | null>;
  teamCount: number;
};

export function firstOf<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function toNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const parsed = typeof value === "string" ? Number.parseFloat(value) : value;
  return Number.isFinite(parsed) ? parsed : null;
}

// Same rule as the Predicted Lineups page: the gameweek holding the soonest
// fixture that hasn't kicked off yet, or the last gameweek once the season
// is over.
export async function resolveUpcomingGameweek(supabase: SupabaseClient): Promise<number> {
  const { data: next, error } = await supabase
    .from("fixtures")
    .select("gameweek")
    .eq("season", FIXTURES_SEASON)
    .gt("kickoff_at", new Date().toISOString())
    .order("kickoff_at", { ascending: true })
    .limit(1);

  if (error) {
    throw new Error(`Unable to resolve the upcoming gameweek: ${error.message}`);
  }

  const upcoming = next?.[0]?.gameweek as number | undefined;
  if (upcoming != null) return upcoming;

  const { data: last } = await supabase
    .from("fixtures")
    .select("gameweek")
    .eq("season", FIXTURES_SEASON)
    .order("gameweek", { ascending: false })
    .limit(1);

  return (last?.[0]?.gameweek as number | undefined) ?? 1;
}

export async function loadGameweekContext(supabase: SupabaseClient, gameweek: number): Promise<GameweekContext> {
  const [fixturesResult, lineupsResult] = await Promise.all([
    supabase
      .from("fixtures")
      .select("home_team, away_team, kickoff_at")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek),
    supabase
      .from("player_lineups")
      .select("player_id, is_starter, status, injury_status, players!inner(team)")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek)
      .range(0, 5000),
  ]);

  if (fixturesResult.error) throw new Error(`Unable to load fixtures: ${fixturesResult.error.message}`);
  if (lineupsResult.error) throw new Error(`Unable to load lineups: ${lineupsResult.error.message}`);

  const fixtures = (fixturesResult.data ?? []) as FixtureRow[];
  const lineupByPlayer = new Map<string, PlayerLineup>();
  const clubLineupStatus = new Map<string, "predicted" | "confirmed">();

  for (const row of (lineupsResult.data ?? []) as unknown as LineupRow[]) {
    lineupByPlayer.set(row.player_id, {
      isStarter: row.is_starter,
      confirmed: row.status === "confirmed",
      injuryStatus: row.injury_status,
    });
    const club = firstOf(row.players)?.team;
    if (club && (row.status === "confirmed" || !clubLineupStatus.has(club))) {
      clubLineupStatus.set(club, row.status);
    }
  }

  const kickoffs = fixtures
    .map((f) => f.kickoff_at)
    .filter((k): k is string => Boolean(k))
    .sort();

  return { gameweek, fixtures, firstKickoffAt: kickoffs[0] ?? null, lineupByPlayer, clubLineupStatus };
}

export function matchInfoFor(context: GameweekContext, playerId: string, club: string): MatchInfo {
  const fixture = context.fixtures.find((f) => f.home_team === club || f.away_team === club) ?? null;
  const isHome = fixture ? fixture.home_team === club : null;
  const lineup = context.lineupByPlayer.get(playerId);
  const clubStatus = context.clubLineupStatus.get(club);

  let lineupStatus: LineupStatus;
  if (!fixture) lineupStatus = "no-match";
  else if (lineup?.isStarter) lineupStatus = "starts";
  else if (lineup?.injuryStatus) lineupStatus = "out";
  else if (clubStatus) lineupStatus = "bench";
  else lineupStatus = "unknown";

  return {
    opponent: fixture ? (isHome ? fixture.away_team : fixture.home_team) : null,
    isHome,
    kickoffAt: fixture?.kickoff_at ?? null,
    lineupStatus,
    lineupConfirmed: lineup ? lineup.confirmed : clubStatus === "confirmed",
  };
}

const POSITION_LETTER: Record<PositionKey, string> = { GK: "G", DEF: "D", MID: "M", FWD: "F" };
const LETTER_POSITION: Record<string, PositionKey> = { G: "GK", D: "DEF", M: "MID", F: "FWD" };

export function difficultyKey(team: string, position: PositionKey): string {
  return `${team}:${POSITION_LETTER[position]}`;
}

// Points each club has given up per start to each position this season.
// Optional: if it can't be read, the pages carry on without matchup info.
export async function loadFixtureDifficulty(supabase: SupabaseClient, season: string): Promise<FixtureDifficulty> {
  const empty: FixtureDifficulty = {
    byTeamAndPosition: new Map(),
    leagueAvgByPosition: { GK: null, DEF: null, MID: null, FWD: null },
    teamCount: 0,
  };

  const { data, error } = await supabase
    .from("team_fixture_difficulty")
    .select("team, position, rank, avg_pts_conceded")
    .eq("season", season);

  if (error || !data) return empty;

  const totals: Record<PositionKey, { sum: number; count: number }> = {
    GK: { sum: 0, count: 0 },
    DEF: { sum: 0, count: 0 },
    MID: { sum: 0, count: 0 },
    FWD: { sum: 0, count: 0 },
  };
  const teams = new Set<string>();

  for (const row of data as Array<{ team: string; position: string; rank: number; avg_pts_conceded: number | string }>) {
    const position = LETTER_POSITION[row.position];
    const avg = toNumber(row.avg_pts_conceded);
    if (!position || avg == null) continue;
    empty.byTeamAndPosition.set(`${row.team}:${row.position}`, { rank: row.rank, avgConceded: avg });
    totals[position].sum += avg;
    totals[position].count += 1;
    teams.add(row.team);
  }

  for (const position of Object.keys(totals) as PositionKey[]) {
    const { sum, count } = totals[position];
    empty.leagueAvgByPosition[position] = count > 0 ? sum / count : null;
  }
  empty.teamCount = teams.size;
  return empty;
}

// The same context for a single club, for pages about one player: avoids
// pulling every lineup row of the gameweek.
export async function loadClubGameweekContext(
  supabase: SupabaseClient,
  gameweek: number,
  club: string
): Promise<GameweekContext> {
  const [fixturesResult, lineupsResult] = await Promise.all([
    supabase
      .from("fixtures")
      .select("home_team, away_team, kickoff_at")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek)
      .or(`home_team.eq.${club},away_team.eq.${club}`),
    supabase
      .from("player_lineups")
      .select("player_id, is_starter, status, injury_status, players!inner(team)")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek)
      .eq("players.team", club)
      .range(0, 500),
  ]);

  if (fixturesResult.error) throw new Error(`Unable to load fixtures: ${fixturesResult.error.message}`);
  if (lineupsResult.error) throw new Error(`Unable to load lineups: ${lineupsResult.error.message}`);

  const fixtures = (fixturesResult.data ?? []) as FixtureRow[];
  const lineupByPlayer = new Map<string, PlayerLineup>();
  const clubLineupStatus = new Map<string, "predicted" | "confirmed">();
  for (const row of (lineupsResult.data ?? []) as unknown as LineupRow[]) {
    lineupByPlayer.set(row.player_id, {
      isStarter: row.is_starter,
      confirmed: row.status === "confirmed",
      injuryStatus: row.injury_status,
    });
    if (row.status === "confirmed" || !clubLineupStatus.has(club)) clubLineupStatus.set(club, row.status);
  }

  return {
    gameweek,
    fixtures,
    firstKickoffAt: fixtures.map((f) => f.kickoff_at).filter((k): k is string => Boolean(k)).sort()[0] ?? null,
    lineupByPlayer,
    clubLineupStatus,
  };
}

export type FixtureEase = "Easy" | "Even" | "Tough";

// Splits the clubs into thirds by points given up to the position.
export function easeFor(difficulty: Difficulty | null | undefined, teamCount: number): FixtureEase | null {
  if (!difficulty || teamCount < 6) return null;
  if (difficulty.rank > (teamCount * 2) / 3) return "Easy";
  if (difficulty.rank <= teamCount / 3) return "Tough";
  return "Even";
}
