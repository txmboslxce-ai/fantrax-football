import type { SupabaseClient } from "@supabase/supabase-js";
import { firstOf, toNumber, type PositionKey } from "@/lib/portal/gameweekContext";
import { getUserLeagueRoster } from "@/lib/portal/leagueRoster";
import { mapPosition } from "@/lib/portal/playerMetrics";

// A lean player list for phones: one row per player with the handful of
// numbers that fit on a phone, instead of the full stats table.

export type PlayerListRow = {
  id: string;
  name: string;
  club: string;
  position: PositionKey;
  seasonPts: number;
  avgPerStart: number | null;
  starts: number;
  avgLast5: number | null;
  startsLast5: number;
  chanceOfPlaying: number | null;
  availabilityStatus: string | null;
  // null when the user's league isn't known.
  owner: "mine" | "taken" | "free" | null;
};

export type PlayersListData = {
  season: string;
  leagueKnown: boolean;
  rows: PlayerListRow[];
};

type FplAvailability = { chance_of_playing_next_round: number | null; status: string | null };
type PlayerEmbed = { name: string; team: string; position: string; fpl_player_data: FplAvailability | FplAvailability[] | null };

export async function getPlayersListData(
  supabase: SupabaseClient,
  season: string,
  userId: string | null,
  leagueId: string | null
): Promise<PlayersListData> {
  const [seasonResult, last5Result, roster] = await Promise.all([
    supabase
      .from("player_window_stats")
      .select(
        "player_id, season_pts, avg_pts_per_start, games_started, players!inner(name, team, position, fpl_player_data(chance_of_playing_next_round, status))"
      )
      .eq("season", season)
      .eq("stat_window", "season")
      .gt("games_played", 0)
      .range(0, 5000),
    supabase
      .from("player_window_stats")
      .select("player_id, avg_pts_per_start, games_started")
      .eq("season", season)
      .eq("stat_window", "last5")
      .range(0, 5000),
    userId && leagueId ? getUserLeagueRoster(userId, leagueId) : Promise.resolve(null),
  ]);

  if (seasonResult.error) throw new Error(`Unable to load players: ${seasonResult.error.message}`);

  const last5 = new Map<string, { avg: number | null; starts: number }>();
  if (!last5Result.error) {
    for (const row of (last5Result.data ?? []) as Array<{ player_id: string; avg_pts_per_start: number | string | null; games_started: number | null }>) {
      const starts = row.games_started ?? 0;
      last5.set(row.player_id, { avg: starts > 0 ? toNumber(row.avg_pts_per_start) : null, starts });
    }
  }

  const mine = new Set(roster?.myTeamPlayerIds ?? []);
  const taken = new Set(roster?.rosteredPlayerIds ?? []);

  const rows: PlayerListRow[] = [];
  for (const row of (seasonResult.data ?? []) as unknown as Array<{
    player_id: string;
    season_pts: number | string | null;
    avg_pts_per_start: number | string | null;
    games_started: number | null;
    players: PlayerEmbed | PlayerEmbed[] | null;
  }>) {
    const player = firstOf(row.players);
    if (!player) continue;
    const availability = firstOf(player.fpl_player_data);
    const recent = last5.get(row.player_id);
    const starts = row.games_started ?? 0;

    rows.push({
      id: row.player_id,
      name: player.name,
      club: player.team,
      position: mapPosition(player.position),
      seasonPts: toNumber(row.season_pts) ?? 0,
      avgPerStart: starts > 0 ? toNumber(row.avg_pts_per_start) : null,
      starts,
      avgLast5: recent?.avg ?? null,
      startsLast5: recent?.starts ?? 0,
      chanceOfPlaying: availability?.chance_of_playing_next_round ?? null,
      availabilityStatus: availability?.status ?? null,
      owner: roster ? (mine.has(row.player_id) ? "mine" : taken.has(row.player_id) ? "taken" : "free") : null,
    });
  }

  rows.sort((a, b) => b.seasonPts - a.seasonPts);
  return { season, leagueKnown: roster != null, rows };
}
