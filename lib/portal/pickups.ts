import type { SupabaseClient } from "@supabase/supabase-js";
import {
  difficultyKey,
  firstOf,
  loadFixtureDifficulty,
  loadGameweekContext,
  matchInfoFor,
  resolveUpcomingGameweek,
  toNumber,
  type LineupStatus,
  type PositionKey,
} from "@/lib/portal/gameweekContext";
import { mapPosition } from "@/lib/portal/playerMetrics";
import { getWatchlistData } from "@/lib/portal/watchlist";
import { FIXTURES_SEASON } from "@/lib/season/fixtures";
import { resolvePortalSeason } from "@/lib/season/portal-season";

// Free agents for the phone Pickups screen. With a connected league that's
// everyone in the player pool nobody in the league owns; without one it falls
// back to the Waiver Wire XI rule (owned by 50% of Fantrax leagues or fewer).

export type Pickup = {
  id: string;
  name: string;
  club: string;
  position: PositionKey;
  opponent: string | null;
  isHome: boolean | null;
  lineupStatus: LineupStatus;
  lineupConfirmed: boolean;
  chanceOfPlaying: number | null;
  availabilityStatus: string | null;
  avgLast5: number | null;
  startsLast5: number;
  avgLast10: number | null;
  startsLast10: number;
  seasonPts: number;
  seasonStarts: number;
  // Opponent's rank for points given up to this position, 1 = fewest.
  opponentRank: number | null;
};

export type PickupsData = {
  leagueKnown: boolean;
  leagueName: string | null;
  gameweek: number;
  season: string;
  difficultyTeamCount: number;
  pickups: Pickup[];
  watchlistedIds: string[];
  watchlistOrderById: Record<string, number>;
};

type FplAvailability = {
  chance_of_playing_next_round: number | null;
  status: string | null;
};

type SeasonWindowRow = {
  player_id: string;
  season_pts: number | string | null;
  games_started: number | null;
  players:
    | {
        name: string;
        team: string;
        position: string;
        ownership_pct: string | null;
        fpl_player_data: FplAvailability | FplAvailability[] | null;
      }
    | Array<{
        name: string;
        team: string;
        position: string;
        ownership_pct: string | null;
        fpl_player_data: FplAvailability | FplAvailability[] | null;
      }>
    | null;
};

type RecentWindowRow = {
  player_id: string;
  stat_window: "last5" | "last10";
  avg_pts_per_start: number | string | null;
  games_started: number | null;
};

const OWNERSHIP_FALLBACK_MAX = 50;

function parseOwnership(value: string | null): number {
  if (!value) return 0;
  const numeric = Number.parseFloat(value.replace("%", "").trim());
  return Number.isFinite(numeric) ? numeric : 0;
}

export async function getPickupsData(supabase: SupabaseClient, userId: string): Promise<PickupsData> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("fantrax_league_id")
    .eq("id", userId)
    .maybeSingle();
  const leagueId = (profile?.fantrax_league_id as string | null | undefined) ?? null;

  const [gameweek, { season }] = await Promise.all([resolveUpcomingGameweek(supabase), resolvePortalSeason(supabase)]);

  const [seasonResult, recentResult, rosterResult, leagueResult, clubsResult, context, difficulty, watchlist] =
    await Promise.all([
      supabase
        .from("player_window_stats")
        .select(
          "player_id, season_pts, games_started, players!inner(name, team, position, ownership_pct, fpl_player_data(chance_of_playing_next_round, status))"
        )
        .eq("season", season)
        .eq("stat_window", "season")
        .gt("games_started", 0)
        .range(0, 5000),
      supabase
        .from("player_window_stats")
        .select("player_id, stat_window, avg_pts_per_start, games_started")
        .eq("season", season)
        .in("stat_window", ["last5", "last10"])
        .range(0, 5000),
      leagueId
        ? supabase.from("league_rosters").select("player_id").eq("profile_id", userId).eq("league_id", leagueId).range(0, 5000)
        : Promise.resolve({ data: null, error: null }),
      leagueId
        ? supabase
            .from("user_fantrax_leagues")
            .select("league_name")
            .eq("profile_id", userId)
            .eq("league_id", leagueId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      // Clubs in this season's fixture list, so players who have left the
      // league don't show up as pickups.
      supabase.from("fixtures").select("home_team, away_team").eq("season", FIXTURES_SEASON).range(0, 5000),
      loadGameweekContext(supabase, gameweek),
      loadFixtureDifficulty(supabase, season),
      getWatchlistData(userId),
    ]);

  if (seasonResult.error) throw new Error(`Unable to load player form: ${seasonResult.error.message}`);
  if (recentResult.error) throw new Error(`Unable to load player form: ${recentResult.error.message}`);
  if (rosterResult.error) throw new Error(`Unable to load your league's rosters: ${rosterResult.error.message}`);

  const rostered = new Set(((rosterResult.data ?? []) as Array<{ player_id: string }>).map((row) => row.player_id));
  // A league whose rosters haven't synced would make everyone look free;
  // treat it like no league and use the ownership fallback instead.
  const leagueKnown = Boolean(leagueId) && rostered.size > 0;

  const clubs = new Set<string>();
  for (const row of (clubsResult.data ?? []) as Array<{ home_team: string; away_team: string }>) {
    clubs.add(row.home_team);
    clubs.add(row.away_team);
  }

  const recent = new Map<string, { last5: number | null; starts5: number; last10: number | null; starts10: number }>();
  for (const row of (recentResult.data ?? []) as RecentWindowRow[]) {
    const entry = recent.get(row.player_id) ?? { last5: null, starts5: 0, last10: null, starts10: 0 };
    const starts = row.games_started ?? 0;
    const avg = starts > 0 ? toNumber(row.avg_pts_per_start) : null;
    if (row.stat_window === "last5") {
      entry.last5 = avg;
      entry.starts5 = starts;
    } else {
      entry.last10 = avg;
      entry.starts10 = starts;
    }
    recent.set(row.player_id, entry);
  }

  const pickups: Pickup[] = [];
  for (const row of (seasonResult.data ?? []) as unknown as SeasonWindowRow[]) {
    const player = firstOf(row.players);
    if (!player) continue;
    if (clubs.size > 0 && !clubs.has(player.team)) continue;
    if (leagueKnown ? rostered.has(row.player_id) : parseOwnership(player.ownership_pct) > OWNERSHIP_FALLBACK_MAX) continue;

    const position = mapPosition(player.position);
    const match = matchInfoFor(context, row.player_id, player.team);
    const availability = firstOf(player.fpl_player_data);
    const form = recent.get(row.player_id);

    pickups.push({
      id: row.player_id,
      name: player.name,
      club: player.team,
      position,
      opponent: match.opponent,
      isHome: match.isHome,
      lineupStatus: match.lineupStatus,
      lineupConfirmed: match.lineupConfirmed,
      chanceOfPlaying: availability?.chance_of_playing_next_round ?? null,
      availabilityStatus: availability?.status ?? null,
      avgLast5: form?.last5 ?? null,
      startsLast5: form?.starts5 ?? 0,
      avgLast10: form?.last10 ?? null,
      startsLast10: form?.starts10 ?? 0,
      seasonPts: toNumber(row.season_pts) ?? 0,
      seasonStarts: row.games_started ?? 0,
      opponentRank: match.opponent
        ? (difficulty.byTeamAndPosition.get(difficultyKey(match.opponent, position))?.rank ?? null)
        : null,
    });
  }

  return {
    leagueKnown,
    leagueName: (leagueResult.data as { league_name?: string | null } | null)?.league_name ?? null,
    gameweek,
    season,
    difficultyTeamCount: difficulty.teamCount,
    pickups,
    watchlistedIds: watchlist.watchlistedIds,
    watchlistOrderById: watchlist.orderById,
  };
}
