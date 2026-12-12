import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPosition } from "@/lib/portal/playerMetrics";
import {
  difficultyKey,
  firstOf,
  loadFixtureDifficulty,
  loadGameweekContext,
  matchInfoFor,
  resolveUpcomingGameweek,
  toNumber,
  type Difficulty,
  type LineupStatus,
  type PositionKey,
} from "@/lib/portal/gameweekContext";
import { pickupsHref, startSitHref } from "@/lib/portal/phoneLinks";
import { resolvePortalSeason } from "@/lib/season/portal-season";

export type { LineupStatus } from "@/lib/portal/gameweekContext";
export type MyTeamPosition = PositionKey;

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
  startsLast5: number | null;
  avgSeason: number | null;
  // How generous this week's opponent is to the player's position.
  opponentDifficulty: Difficulty | null;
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
      leagueId: string;
      teamId: string;
      leagueName: string | null;
      teamName: string | null;
      gameweek: number;
      firstKickoffAt: string | null;
      players: MyTeamPlayer[];
      alerts: MyTeamAlert[];
      // Average points a club gives up per start, by position, and how many
      // clubs the difficulty ranks span (so rank 20 of 20 reads right).
      leagueAvgConceded: Record<MyTeamPosition, number | null>;
      difficultyTeamCount: number;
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

const POSITION_ORDER: Record<MyTeamPosition, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };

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
      const doubtful = player.chanceOfPlaying != null && player.chanceOfPlaying > 0;
      alerts.push({
        playerId: player.id,
        title: `${player.name} is ${label}`,
        detail: player.availabilityNews?.trim() || (doubtful ? "Compare with a teammate in Start or sit" : "Find a replacement in Pickups"),
        href: doubtful ? startSitHref(player.id) : pickupsHref(player.position),
      });
      continue;
    }

    if (player.lineupStatus === "out") {
      alerts.push({
        playerId: player.id,
        title: `${player.name} is listed out`,
        detail: "Find a replacement in Pickups",
        href: pickupsHref(player.position),
      });
    } else if (player.lineupStatus === "bench") {
      alerts.push({
        playerId: player.id,
        title: `${player.name} is ${player.lineupConfirmed ? "on the bench" : "predicted on the bench"}`,
        detail: player.lineupConfirmed ? "Confirmed lineup. Who starts instead?" : "Predicted lineup, can still change. Who starts instead?",
        href: startSitHref(player.id),
      });
    } else if (player.lineupStatus === "no-match") {
      alerts.push({
        playerId: player.id,
        title: `${player.name} has no match this gameweek`,
        detail: "Find a replacement in Pickups",
        href: pickupsHref(player.position),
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

  const [playersResult, context, formResult, difficulty] = await Promise.all([
    supabase
      .from("players")
      .select("id, name, team, position, fpl_player_data(chance_of_playing_next_round, status, news)")
      .in("id", playerIds),
    loadGameweekContext(supabase, gameweek),
    supabase
      .from("player_window_stats")
      .select("player_id, stat_window, avg_pts_per_start, games_started")
      .eq("season", statsSeason)
      .in("stat_window", ["last5", "season"])
      .in("player_id", playerIds),
    loadFixtureDifficulty(supabase, statsSeason),
  ]);

  if (playersResult.error) throw new Error(`Unable to load your players: ${playersResult.error.message}`);

  // Form is a nice-to-have: if the summaries can't be read, show the squad
  // without averages rather than failing the whole page.
  const formByPlayer = new Map<string, { last5: number | null; startsLast5: number | null; season: number | null }>();
  if (!formResult.error) {
    for (const row of (formResult.data ?? []) as Array<{
      player_id: string;
      stat_window: string;
      avg_pts_per_start: number | string | null;
      games_started: number | null;
    }>) {
      const entry = formByPlayer.get(row.player_id) ?? { last5: null, startsLast5: null, season: null };
      const avg = toNumber(row.avg_pts_per_start);
      if (row.stat_window === "last5") {
        entry.last5 = avg;
        entry.startsLast5 = row.games_started ?? null;
      } else {
        entry.season = avg;
      }
      formByPlayer.set(row.player_id, entry);
    }
  }

  const players: MyTeamPlayer[] = ((playersResult.data ?? []) as unknown as PlayerRow[]).map((row) => {
    const position = mapPosition(row.position);
    const match = matchInfoFor(context, row.id, row.team);
    const availability = firstOf(row.fpl_player_data);
    const form = formByPlayer.get(row.id);

    return {
      id: row.id,
      name: row.name,
      club: row.team,
      position,
      ...match,
      chanceOfPlaying: availability?.chance_of_playing_next_round ?? null,
      availabilityStatus: availability?.status ?? null,
      availabilityNews: availability?.news ?? null,
      avgLast5: form?.last5 ?? null,
      startsLast5: form?.startsLast5 ?? null,
      avgSeason: form?.season ?? null,
      opponentDifficulty: match.opponent
        ? (difficulty.byTeamAndPosition.get(difficultyKey(match.opponent, position)) ?? null)
        : null,
    };
  });

  players.sort(
    (a, b) => POSITION_ORDER[a.position] - POSITION_ORDER[b.position] || (b.avgLast5 ?? -1) - (a.avgLast5 ?? -1)
  );

  return {
    state: "ready",
    leagueId,
    teamId,
    leagueName,
    teamName,
    gameweek,
    firstKickoffAt: context.firstKickoffAt,
    players,
    alerts: buildAlerts(players),
    leagueAvgConceded: difficulty.leagueAvgByPosition,
    difficultyTeamCount: difficulty.teamCount,
  };
}
