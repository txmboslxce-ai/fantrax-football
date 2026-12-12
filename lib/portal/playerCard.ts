import type { SupabaseClient } from "@supabase/supabase-js";
import {
  difficultyKey,
  easeFor,
  firstOf,
  loadClubGameweekContext,
  loadFixtureDifficulty,
  matchInfoFor,
  resolveUpcomingGameweek,
  toNumber,
  type FixtureEase,
  type MatchInfo,
  type PositionKey,
} from "@/lib/portal/gameweekContext";
import { getUserLeagueRoster } from "@/lib/portal/leagueRoster";
import { mapPosition } from "@/lib/portal/playerMetrics";
import { getWatchlistData } from "@/lib/portal/watchlist";
import { FIXTURES_SEASON } from "@/lib/season/fixtures";
import { resolvePortalSeason } from "@/lib/season/portal-season";

// The phone player card: just what's needed to decide about a player on the
// go. The full page (radars, gameweek table, charts) stays one tap away.

export type PlayerCardData = {
  id: string;
  name: string;
  club: string;
  clubName: string;
  position: PositionKey;
  season: string;
  thisWeek: MatchInfo & { gameweek: number };
  chanceOfPlaying: number | null;
  availabilityStatus: string | null;
  news: string | null;
  newsLink: string | null;
  avgPerStart: number | null;
  avgGhostPerStart: number | null;
  avgLast5: number | null;
  starts: number;
  seasonPts: number | null;
  ownershipPct: string | null;
  recent: Array<{ gameweek: number; points: number; started: boolean }>;
  upcoming: Array<{ gameweek: number; opponent: string; isHome: boolean; ease: FixtureEase | null }>;
  // null when we don't know the user's league.
  leagueStatus: { kind: "mine" } | { kind: "owned"; teamName: string } | { kind: "free" } | null;
  watchlisted: boolean;
};

type FplAvailability = {
  status: string | null;
  chance_of_playing_next_round: number | null;
  news: string | null;
  scout_news_link: string | null;
};

type PlayerRow = {
  id: string;
  name: string;
  team: string;
  position: string;
  ownership_pct: string | null;
  fpl_player_data: FplAvailability | FplAvailability[] | null;
};

type WindowRow = {
  stat_window: string;
  avg_pts_per_start: number | string | null;
  avg_ghost_per_start: number | string | null;
  games_started: number | null;
  season_pts: number | string | null;
};

export async function getPlayerCardData(
  supabase: SupabaseClient,
  playerId: string,
  userId: string | null
): Promise<PlayerCardData | null> {
  const [{ data: player, error: playerError }, gameweek, { season }] = await Promise.all([
    supabase
      .from("players")
      .select("id, name, team, position, ownership_pct, fpl_player_data(status, chance_of_playing_next_round, news, scout_news_link)")
      .eq("id", playerId)
      .maybeSingle(),
    resolveUpcomingGameweek(supabase),
    resolvePortalSeason(supabase),
  ]);

  if (playerError) throw new Error(`Unable to load player: ${playerError.message}`);
  if (!player) return null;

  const row = player as unknown as PlayerRow;
  const position = mapPosition(row.position);

  const [context, windowsResult, gameweeksResult, fixturesResult, teamResult, difficulty, profileResult, watchlist] =
    await Promise.all([
      loadClubGameweekContext(supabase, gameweek, row.team),
      supabase
        .from("player_window_stats")
        .select("stat_window, avg_pts_per_start, avg_ghost_per_start, games_started, season_pts")
        .eq("season", season)
        .eq("player_id", playerId)
        .in("stat_window", ["season", "last5"]),
      supabase
        .from("player_gameweeks")
        .select("gameweek, games_played, games_started, raw_fantrax_pts")
        .eq("season", season)
        .eq("player_id", playerId)
        .gt("games_played", 0)
        .order("gameweek", { ascending: false })
        .limit(5),
      supabase
        .from("fixtures")
        .select("gameweek, home_team, away_team, kickoff_at")
        .eq("season", FIXTURES_SEASON)
        .gt("gameweek", gameweek)
        .or(`home_team.eq.${row.team},away_team.eq.${row.team}`)
        .order("gameweek", { ascending: true })
        .limit(3),
      supabase.from("teams").select("full_name, name").eq("abbrev", row.team).maybeSingle(),
      loadFixtureDifficulty(supabase, season),
      userId
        ? supabase.from("profiles").select("fantrax_league_id").eq("id", userId).maybeSingle()
        : Promise.resolve({ data: null }),
      userId ? getWatchlistData(userId) : Promise.resolve({ watchlistedIds: [] as string[], orderById: {} }),
    ]);

  if (windowsResult.error) throw new Error(`Unable to load player form: ${windowsResult.error.message}`);
  if (gameweeksResult.error) throw new Error(`Unable to load recent gameweeks: ${gameweeksResult.error.message}`);
  if (fixturesResult.error) throw new Error(`Unable to load fixtures: ${fixturesResult.error.message}`);

  const leagueId = (profileResult.data as { fantrax_league_id?: string | null } | null)?.fantrax_league_id ?? null;
  const roster = userId && leagueId ? await getUserLeagueRoster(userId, leagueId) : null;

  const windows = new Map(((windowsResult.data ?? []) as WindowRow[]).map((w) => [w.stat_window, w]));
  const seasonWindow = windows.get("season");
  const last5Window = windows.get("last5");
  const availability = firstOf(row.fpl_player_data);
  const team = teamResult.data as { full_name?: string | null; name?: string | null } | null;

  let leagueStatus: PlayerCardData["leagueStatus"] = null;
  if (roster) {
    if (roster.myTeamPlayerIds.includes(playerId)) leagueStatus = { kind: "mine" };
    else if (roster.teamByPlayerId[playerId]) leagueStatus = { kind: "owned", teamName: roster.teamByPlayerId[playerId] };
    else leagueStatus = { kind: "free" };
  }

  return {
    id: row.id,
    name: row.name,
    club: row.team,
    clubName: team?.full_name ?? team?.name ?? row.team,
    position,
    season,
    thisWeek: { gameweek, ...matchInfoFor(context, row.id, row.team) },
    chanceOfPlaying: availability?.chance_of_playing_next_round ?? null,
    availabilityStatus: availability?.status ?? null,
    news: availability?.news?.trim() || null,
    newsLink: availability?.scout_news_link?.trim() || null,
    avgPerStart: toNumber(seasonWindow?.avg_pts_per_start),
    avgGhostPerStart: toNumber(seasonWindow?.avg_ghost_per_start),
    avgLast5: last5Window?.games_started ? toNumber(last5Window.avg_pts_per_start) : null,
    starts: seasonWindow?.games_started ?? 0,
    seasonPts: toNumber(seasonWindow?.season_pts),
    ownershipPct: row.ownership_pct,
    recent: ((gameweeksResult.data ?? []) as Array<{ gameweek: number; games_started: number | null; raw_fantrax_pts: number | string | null }>)
      .map((g) => ({ gameweek: g.gameweek, points: toNumber(g.raw_fantrax_pts) ?? 0, started: (g.games_started ?? 0) > 0 }))
      .reverse(),
    upcoming: ((fixturesResult.data ?? []) as Array<{ gameweek: number; home_team: string; away_team: string }>).map((f) => {
      const isHome = f.home_team === row.team;
      const opponent = isHome ? f.away_team : f.home_team;
      return {
        gameweek: f.gameweek,
        opponent,
        isHome,
        ease: easeFor(difficulty.byTeamAndPosition.get(difficultyKey(opponent, position)), difficulty.teamCount),
      };
    }),
    leagueStatus,
    watchlisted: watchlist.watchlistedIds.includes(playerId),
  };
}
