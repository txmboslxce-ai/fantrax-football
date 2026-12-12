import type { Metadata } from "next";
import { redirect } from "next/navigation";
import StartSitView from "@/app/portal/start-sit/StartSitView";
import EmptyState from "@/components/portal/phone/EmptyState";
import { getMyTeamData } from "@/lib/portal/myTeam";
import { defaultPair } from "@/lib/portal/startSit";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export const metadata: Metadata = { title: "Who do I start?" };

type PageProps = {
  searchParams: Promise<{ a?: string | string[]; b?: string | string[] }>;
};

function single(value: string | string[] | undefined): string | null {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

export default async function StartSitPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/portal/start-sit");
  }

  const data = await getMyTeamData(supabase, user.id);

  if (data.state !== "ready") {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="sr-only md:not-sr-only md:text-4xl md:font-black">Who do I start?</h1>
        <EmptyState
          title={data.state === "no-league" ? "Connect your Fantrax league" : "Pick your team"}
          body="Start or sit compares players from your own squad, so we need to know which team is yours."
          href="/portal/my-league"
          cta={data.state === "no-league" ? "Connect Fantrax" : "Open My League"}
        />
      </div>
    );
  }

  const pair = defaultPair(data.players, data.leagueAvgConceded, single(params.a), single(params.b));

  if (!pair) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="sr-only md:not-sr-only md:text-4xl md:font-black">Who do I start?</h1>
        <EmptyState
          title="Not enough players yet"
          body="Your roster needs at least two players to compare. If it looks wrong, resync it from My League."
          href="/portal/my-league"
          cta="Open My League"
        />
      </div>
    );
  }

  return (
    <StartSitView
      key={pair.join(":")}
      players={data.players}
      initialPair={pair}
      gameweek={data.gameweek}
      leagueAvgConceded={data.leagueAvgConceded}
      fantraxHref={`https://www.fantrax.com/fantasy/league/${encodeURIComponent(data.leagueId)}/team/roster;teamId=${encodeURIComponent(data.teamId)}`}
    />
  );
}
