import { notFound } from "next/navigation";
import PlayerCardView from "./PlayerCardView";
import { getPlayerCardData } from "@/lib/portal/playerCard";
import { fullViewHref } from "@/lib/portal/phoneView";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export default async function PhonePlayerCard({ id }: { id: string }) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const data = await getPlayerCardData(supabase, id, user?.id ?? null);
  if (!data) notFound();
  return <PlayerCardView data={data} fullHref={fullViewHref(`/portal/players/${id}`)} />;
}
