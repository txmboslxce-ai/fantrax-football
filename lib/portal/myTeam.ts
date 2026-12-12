import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPosition } from "@/lib/portal/playerMetrics";
import { FIXTURES_SEASON } from "@/lib/season/fixtures";
import { resolvePortalSeason } from "@/lib/season/portal-season";

export type MyTeamPosition = "GK" | "DEF" | "MID" | "FWD";

// What the predicted (or confirmed) lineups say about a player this gameweek.
// "unknown" means lineups for their match haven't been published yet;
// "no-match" means their club doesn't play this gameweek at all.
export type LineupStatus = "starts" | "bench" | "out" | "unknown" | "no-match";

export type MyTeamPlayer = {
  id: string;
  name: string;
  club: string;
  position: MyTeamPosition;
  opponent: string | null;
  isHome: boolean | null;
  kickoffAt: string | null;
  lineupStatus: LineupStatus;
  lineupConfirmed: boolean;
  chanceOfPlaying: number | null;
  availabilityStatus: string | null;
  availabilityNews: string | null;
  avgLast5: number | null;
};

export type MyTeamAlert = {
  playerId: string;
  title: string;
  detail: string;
  href: string;
};

export type MyTeamData =
  | { state: "no-league" }
  | { state: "no-team"; leagueName: string | null }
  | {
      state: "ready";
      leagueName: string | null;
      teamName: string | null;
      gameweek: number;
      firstKickoffAt: string | null;
      players: MyTeamPlayer[];
      alerts: MyTeamAlert[];
    };

type FplAvailability = {
  chance_of_playing_next_round: number | null;
  status: string | null;
  news: string | null;
};

type PlayerRow = {
  id: string;
  name: string;
  team: string;
  position: string;
  fpl_player_data: FplAvailability | FplAvailability[] | null;
};

type FixtureRow = {
  home_team: string;
  away_team: string;
  kickoff_at: string | null;
};

type LineupRow = {
  player_id: string;
  is_starter: boolean;
  status: "predicted" | "confirmed";
  injury_status: string | null;
};

type TeamPlayerLineRow = {
  players: { team: string } | Array<{ team: string }> | null;
  status: "predicted" | "confirmed";
};

const POSITION_ORDER: Record<MyTeamPosition, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };
const PICKUPS_HREF = "/portal/players?tab=waiver";

// Same rule as the Predicted Lineups page: the gameweek holding the soonest
// fixture that hasn't kicked off yet, or the last gameweek once the season
// is over.
async function resolveUpcomingGameweek(supabase: SupabaseClient): Promise<number> {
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

function firstOf<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

function availabilityLabel(chance: number | null, status: string | null): string | null {
  if (chance == null || chance === 100) return null;
  if (chance === 0) {
    if (status === "s") return "suspended";
    if (status === "i") return "injured";
    return "unavailable";
  }
  return `a doubt (${chance}%)`;
}

function buildAlerts(players: MyTeamPlayer[]): MyTeamAlert[] {
  const alerts: MyTeamAlert[] = [];

  for (const player of players) {
    const label = availabilityLabel(player.chanceOfPlaying, player.availabilityStatus);
    if (label) {
      alerts.push({
        playerId: player.id,
        title: `${player.name} is ${label}`,
        detail: player.availabilityNews?.trim() || "Find a replacement in Pickups",
        href: PICKUPS_HREF,
      });
      continue;
    }

    if (player.lineupStatus === "out") {
      alerts.push({
        playerId: player.id,
        title: `${player.name} is listed out`,
        detail: "Find a replacement in Pickups",
        href: PICKUPS_HREF,
      });
    } else if (player.lineupStatus === "bench") {
      alerts.push({
        playerId: player.id,
        title: `${player.name} is ${player.lineupConfirmed ? "on the bench" : "predicted on the bench"}`,
        detail: player.lineupConfirmed ? "Confirmed lineup" : "Predicted lineup, can still change",
        href: `/portal/players/${player.id}`,
      });
    } else if (player.lineupStatus === "no-match") {
      alerts.push({
        playerId: player.id,
        title: `${player.name} has no match this gameweek`,
        detail: "Find a replacement in Pickups",
        href: PICKUPS_HREF,
      });
    }
  }

  return alerts;
}

export async function getMyTeamData(supabase: SupabaseClient, userId: string): Promise<MyTeamData> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("fantrax_league_id, fantrax_team_id, fantrax_team_name")
    .eq("id", userId)
    .maybeSingle();

  const leagueId = (profile?.fantrax_league_id as string | null | undefined) ?? null;
  const teamId = (profile?.fantrax_team_id as string | null | undefined) ?? null;

  if (!leagueId) {
    return { state: "no-league" };
  }

  const [{ data: leagueRow }, { data: rosterRows, error: rosterError }] = await Promise.all([
    supabase
      .from("user_fantrax_leagues")
      .select("league_name, team_name")
      .eq("profile_id", userId)
      .eq("league_id", leagueId)
      .maybeSingle(),
    teamId
      ? supabase
          .from("league_rosters")
          .select("player_id")
          .eq("profile_id", userId)
          .eq("league_id", leagueId)
          .eq("team_id", teamId)
      : Promise.resolve({ data: [] as Array<{ player_id: string }>, error: null }),
  ]);

  if (rosterError) {
    throw new Error(`Unable to load your roster: ${rosterError.message}`);
  }

  const leagueName = (leagueRow?.league_name as string | null | undefined) ?? null;
  const teamName =
    (leagueRow?.team_name as string | null | undefined) ?? (profile?.fantrax_team_name as string | null | undefined) ?? null;
  const playerIds = (rosterRows ?? []).map((row) => row.player_id as string);

  if (!teamId || playerIds.length === 0) {
    return { state: "no-team", leagueName };
  }

  const [gameweek, { season: statsSeason }] = await Promise.all([
    resolveUpcomingGameweek(supabase),
    resolvePortalSeason(supabase),
  ]);

  const [playersResult, fixturesResult, lineupsResult, teamLinesResult, formResult] = await Promise.all([
    supabase
      .from("players")
      .select("id, name, team, position, fpl_player_data(chance_of_playing_next_round, status, news)")
      .in("id", playerIds),
    supabase
      .from("fixtures")
      .select("home_team, away_team, kickoff_at")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek),
    supabase
      .from("player_lineups")
      .select("player_id, is_starter, status, injury_status")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek)
      .in("player_id", playerIds),
    // Which clubs have any lineup published this gameweek, so a player
    // missing from a published lineup reads as "bench", not "unknown".
    supabase
      .from("player_lineups")
      .select("status, players!inner(team)")
      .eq("season", FIXTURES_SEASON)
      .eq("gameweek", gameweek),
    supabase
      .from("player_window_stats")
      .select("player_id, avg_pts_per_start")
      .eq("season", statsSeason)
      .eq("stat_window", "last5")
      .in("player_id", playerIds),
  ]);

  if (playersResult.error) throw new Error(`Unable to load your players: ${playersResult.error.message}`);
  if (fixturesResult.error) throw new Error(`Unable to load fixtures: ${fixturesResult.error.message}`);
  if (lineupsResult.error) throw new Error(`Unable to load lineups: ${lineupsResult.error.message}`);
  if (teamLinesResult.error) throw new Error(`Unable to load lineups: ${teamLinesResult.error.message}`);

  const fixtures = (fixturesResult.data ?? []) as FixtureRow[];
  const lineupByPlayer = new Map(((lineupsResult.data ?? []) as LineupRow[]).map((row) => [row.player_id, row]));

  const clubLineupStatus = new Map<string, "predicted" | "confirmed">();
  for (const row of (teamLinesResult.data ?? []) as unknown as TeamPlayerLineRow[]) {
    const club = firstOf(row.players)?.team;
    if (!club) continue;
    if (row.status === "confirmed" || !clubLineupStatus.has(club)) {
      clubLineupStatus.set(club, row.status);
    }
  }

  // Form is a nice-to-have: if the summaries can't be read, show the squad
  // without averages rather than failing the whole page.
  const avgByPlayer = new Map<string, number>();
  if (!formResult.error) {
    for (const row of (formResult.data ?? []) as Array<{ player_id: string; avg_pts_per_start: number | string | null }>) {
      const value = typeof row.avg_pts_per_start === "string" ? Number.parseFloat(row.avg_pts_per_start) : row.avg_pts_per_start;
      if (value != null && Number.isFinite(value)) avgByPlayer.set(row.player_id, value);
    }
  }

  const players: MyTeamPlayer[] = ((playersResult.data ?? []) as unknown as PlayerRow[]).map((row) => {
    const fixture = fixtures.find((f) => f.home_team === row.team || f.away_team === row.team) ?? null;
    const isHome = fixture ? fixture.home_team === row.team : null;
    const availability = firstOf(row.fpl_player_data);
    const lineup = lineupByPlayer.get(row.id);
    const clubStatus = clubLineupStatus.get(row.team);

    let lineupStatus: LineupStatus;
    if (!fixture) lineupStatus = "no-match";
    else if (lineup?.is_starter) lineupStatus = "starts";
    else if (lineup?.injury_status) lineupStatus = "out";
    else if (clubStatus) lineupStatus = "bench";
    else lineupStatus = "unknown";

    return {
      id: row.id,
      name: row.name,
      club: row.team,
      position: mapPosition(row.position),
      opponent: fixture ? (isHome ? fixture.away_team : fixture.home_team) : null,
      isHome,
      kickoffAt: fixture?.kickoff_at ?? null,
      lineupStatus,
      lineupConfirmed: (lineup?.status ?? clubStatus) === "confirmed",
      chanceOfPlaying: availability?.chance_of_playing_next_round ?? null,
      availabilityStatus: availability?.status ?? null,
      availabilityNews: availability?.news ?? null,
      avgLast5: avgByPlayer.get(row.id) ?? null,
    };
  });

  players.sort(
    (a, b) => POSITION_ORDER[a.position] - POSITION_ORDER[b.position] || (b.avgLast5 ?? -1) - (a.avgLast5 ?? -1)
  );

  const kickoffs = fixtures
    .map((f) => f.kickoff_at)
    .filter((k): k is string => Boolean(k))
    .sort();

  return {
    state: "ready",
    leagueName,
    teamName,
    gameweek,
    firstKickoffAt: kickoffs[0] ?? null,
    players,
    alerts: buildAlerts(players),
  };
}
