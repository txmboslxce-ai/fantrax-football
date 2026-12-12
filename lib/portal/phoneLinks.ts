import type { PositionKey } from "@/lib/portal/gameweekContext";

export function pickupsHref(position?: PositionKey): string {
  return position ? `/portal/pickups?pos=${position}` : "/portal/pickups";
}

export function startSitHref(playerId?: string): string {
  return playerId ? `/portal/start-sit?a=${encodeURIComponent(playerId)}` : "/portal/start-sit";
}
