import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PickupsView from "@/app/portal/pickups/PickupsView";
import type { PositionKey } from "@/lib/portal/gameweekContext";
import { getPickupsData } from "@/lib/portal/pickups";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Pickups" };

type PageProps = {
  searchParams: Promise<{ pos?: string | string[] }>;
};

const POSITIONS: PositionKey[] = ["GK", "DEF", "MID", "FWD"];

export default async function PickupsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/portal/pickups");
  }

  const rawPosition = (Array.isArray(params.pos) ? params.pos[0] : params.pos)?.toUpperCase();
  const initialPosition = POSITIONS.find((p) => p === rawPosition) ?? "ALL";
  const data = await getPickupsData(supabase, user.id);

  return <PickupsView data={data} initialPosition={initialPosition} />;
}
