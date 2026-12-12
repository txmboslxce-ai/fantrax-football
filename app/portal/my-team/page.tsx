import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MyTeamView from "@/app/portal/my-team/MyTeamView";
import { getMyTeamData } from "@/lib/portal/myTeam";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "My Team" };

export default async function MyTeamPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/portal/my-team");
  }

  const data = await getMyTeamData(supabase, user.id);
  return <MyTeamView data={data} />;
}
