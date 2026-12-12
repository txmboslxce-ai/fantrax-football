import PlayersListView from "@/app/portal/players/PlayersListView";
import { fullViewHref } from "@/lib/portal/phoneView";
import { getPlayersListData } from "@/lib/portal/playersList";
import { resolvePortalSeason } from "@/lib/season/portal-season";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export default async function PhonePlayersList({ requestedSeason }: { requestedSeason?: string }) {
  const supabase = await createServerSupabaseClient();
  const [
    {
      data: { user },
    },
    { season },
  ] = await Promise.all([supabase.auth.getUser(), resolvePortalSeason(supabase, requestedSeason)]);

  const { data: profile } = user
    ? await supabase.from("profiles").select("fantrax_league_id").eq("id", user.id).maybeSingle()
    : { data: null };

  const data = await getPlayersListData(supabase, season, user?.id ?? null, profile?.fantrax_league_id ?? null);
  return <PlayersListView data={data} fullHref={fullViewHref("/portal/players?tab=players")} />;
}
