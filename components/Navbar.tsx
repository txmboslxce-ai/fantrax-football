"use client";

import { createClient } from "@/lib/supabase";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type NavbarProps = {
  isLoggedIn: boolean;
  isAdmin?: boolean;
  isWriter?: boolean;
};

type PlayerSearchRow = {
  id: string;
  name: string;
};

type TeamSearchRow = {
  abbrev: string;
  name: string | null;
  full_name: string | null;
};

type SearchResult =
  | {
      type: "player";
      id: string;
      label: string;
      href: string;
    }
  | {
      type: "team";
      id: string;
      label: string;
      href: string;
    };

type FantraxLeague = {
  league_id: string;
  league_name: string;
  team_name: string | null;
};

const links = [
  { href: "/", label: "Home" },
  { href: "/episodes", label: "Episodes" },
  { href: "/articles", label: "Articles" },
  { href: "/contact", label: "Contact" },
];

function normalizeSearchTerm(value: string): string {
  return value.trim().replace(/[%_,]/g, " ");
}

export function PortalSearch({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const runSearch = useCallback(
    async (value: string) => {
      const normalized = normalizeSearchTerm(value);
      if (!normalized) {
        setResults([]);
        setShowDropdown(false);
        return;
      }

      setIsLoading(true);
      const pattern = `%${normalized}%`;

      const [playersResponse, teamsResponse] = await Promise.all([
        supabase.from("players").select("id, name").ilike("name", pattern).order("name").limit(5),
        supabase
          .from("teams")
          .select("abbrev, name, full_name")
          .or(`name.ilike.${pattern},full_name.ilike.${pattern}`)
          .order("full_name")
          .limit(5),
      ]);

      if (playersResponse.error || teamsResponse.error) {
        setResults([]);
        setShowDropdown(true);
        setIsLoading(false);
        return;
      }

      const playerResults = ((playersResponse.data ?? []) as PlayerSearchRow[]).map((player) => ({
        type: "player" as const,
        id: player.id,
        label: player.name,
        href: `/portal/players/${player.id}`,
      }));

      const teamResults = ((teamsResponse.data ?? []) as TeamSearchRow[]).map((team) => ({
        type: "team" as const,
        id: team.abbrev,
        label: team.full_name || team.name || team.abbrev,
        href: `/portal/teams?team=${encodeURIComponent(team.abbrev)}`,
      }));

      const mergedResults = [...playerResults, ...teamResults]
        .sort((a, b) => a.label.localeCompare(b.label))
        .slice(0, 5);

      setResults(mergedResults);
      setShowDropdown(true);
      setIsLoading(false);
    },
    [supabase]
  );

  const handleSelect = useCallback(
    (href: string) => {
      setShowDropdown(false);
      setResults([]);
      router.push(href);
      onNavigate?.();
    },
    [onNavigate, router]
  );

  return (
    <div ref={containerRef} className={compact ? "relative w-full" : "relative min-w-0 w-full max-w-64"}>
      <input
        type="search"
        value={query}
        onChange={(event) => {
          const nextValue = event.target.value;
          setQuery(nextValue);
          const normalized = normalizeSearchTerm(nextValue);
          if (normalized.length >= 2) {
            void runSearch(normalized);
          } else {
            setResults([]);
            setShowDropdown(false);
          }
        }}
        onFocus={() => {
          const normalized = normalizeSearchTerm(query);
          if (normalized.length >= 2) {
            void runSearch(normalized);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void runSearch(query);
          }
        }}
        placeholder="Search players or teams"
        className="w-full rounded-md border border-brand-cream/30 bg-brand-dark px-3 py-2 text-sm text-brand-cream placeholder:text-brand-creamDark focus:border-brand-green focus:outline-none"
        aria-label="Search players and teams"
      />

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-2 max-h-64 overflow-y-auto rounded-md border border-brand-cream/20 bg-brand-dark shadow-lg">
          {isLoading ? (
            <p className="px-3 py-2 text-xs text-brand-creamDark">Searching...</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-xs text-brand-creamDark">No results</p>
          ) : (
            results.map((result) => (
              <button
                key={`${result.type}-${result.id}`}
                type="button"
                onClick={() => handleSelect(result.href)}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-brand-cream transition-colors hover:bg-brand-green/20"
              >
                <span className="truncate">{result.label}</span>
                <span className="ml-3 shrink-0 text-xs uppercase text-brand-creamDark">{result.type}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function LeagueSwitcher({ onSwitched }: { onSwitched?: () => void }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [leagues, setLeagues] = useState<FantraxLeague[]>([]);
  const [activeLeagueId, setActiveLeagueId] = useState<string | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadLeagues() {
      try {
        const response = await fetch("/api/fantrax/leagues", { credentials: "same-origin" });
        if (!response.ok) {
          console.error("[LeagueSwitcher] Failed to load leagues:", response.status);
          return;
        }
        const data = (await response.json()) as { leagues?: FantraxLeague[]; activeLeagueId?: string | null };
        if (!cancelled) {
          setLeagues(data.leagues ?? []);
          setActiveLeagueId(data.activeLeagueId ?? null);
        }
      } catch (error) {
        console.error("[LeagueSwitcher] Failed to load leagues:", error);
      }
    }

    void loadLeagues();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  async function switchLeague(leagueId: string) {
    if (!leagueId || leagueId === activeLeagueId) return;

    setIsSwitching(true);
    setError(null);
    try {
      const response = await fetch("/api/fantrax/switch-league", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leagueId }),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(data.message ?? "Unable to switch leagues.");
        return;
      }

      setActiveLeagueId(leagueId);
      setShowDropdown(false);
      onSwitched?.();
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSwitching(false);
    }
  }

  if (leagues.length === 0) return null;

  const activeLeague = leagues.find((league) => league.league_id === activeLeagueId);

  return (
    <div ref={containerRef} className="relative min-w-0 w-full max-w-[12rem]">
      <button
        type="button"
        onClick={() => setShowDropdown((current) => !current)}
        disabled={isSwitching}
        aria-label="Switch Fantrax league"
        aria-expanded={showDropdown}
        className="w-full rounded-md border border-brand-cream/30 bg-brand-dark px-2 py-1 text-left font-heading focus:border-brand-green focus:outline-none disabled:cursor-wait disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-1">
          {isSwitching ? (
            <span className="min-w-0 flex-1 truncate text-[11px] text-brand-cream">Switching league…</span>
          ) : activeLeague ? (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] text-brand-cream">{activeLeague.league_name}</span>
              {activeLeague.team_name ? (
                <span className="block truncate text-[10px] text-brand-creamDark">{activeLeague.team_name}</span>
              ) : null}
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-[11px] text-brand-cream">Select league</span>
          )}
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-4 w-4 shrink-0 text-brand-creamDark transition-transform ${showDropdown ? "rotate-180" : ""}`}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>
      {showDropdown ? (
        <div className="absolute left-0 right-0 z-50 mt-2 max-h-64 overflow-y-auto rounded-md border border-brand-cream/20 bg-brand-dark shadow-lg">
          {leagues.map((league) => (
            <button
              key={league.league_id}
              type="button"
              onClick={() => void switchLeague(league.league_id)}
              disabled={isSwitching || league.league_id === activeLeagueId}
              className="w-full px-3 py-2 text-left font-heading text-xs text-brand-cream transition-colors hover:bg-brand-green/20 disabled:cursor-default disabled:bg-brand-green/10 disabled:text-brand-creamDark"
            >
              {league.team_name ? `${league.league_name} — ${league.team_name}` : league.league_name}
            </button>
          ))}
        </div>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}

export default function Navbar({ isLoggedIn, isAdmin = false, isWriter = false }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <header data-site-header className="sticky top-0 z-50 border-b border-brand-green/40 bg-brand-dark text-brand-cream">
      <div className="flex w-full items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-3" aria-label="Draft Academical home">
            <Image
              src="/logo-mark.png"
              alt="Draft Academical logo"
              width={44}
              height={44}
              className="h-11 w-11 rounded-lg border border-brand-cream/30 object-cover"
              priority
            />
            <span className="text-sm font-semibold tracking-wide sm:text-base">Draft Academical</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm lg:flex">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="font-heading transition-colors hover:text-brand-greenLight">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex min-w-0 items-center gap-3">
          <nav className="hidden min-w-0 items-center gap-3 text-sm lg:flex">
          {isLoggedIn ? (
            <>
              <PortalSearch />
              <LeagueSwitcher />
              <Link
                href="/portal"
                className="rounded-md bg-brand-green px-4 py-2 font-heading font-semibold text-brand-cream transition-colors hover:bg-brand-greenLight"
              >
                Portal
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="rounded-md border border-amber-400/50 bg-amber-500/10 px-4 py-2 font-heading font-semibold text-amber-200 transition-colors hover:bg-amber-500/20"
                >
                  Admin
                </Link>
              )}
              {isWriter && (
                <Link
                  href="/studio"
                  className="rounded-md border border-brand-greenLight/60 bg-brand-greenLight/20 px-4 py-2 font-heading font-semibold text-brand-cream transition-colors hover:bg-brand-greenLight/30"
                >
                  Studio
                </Link>
              )}
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-md bg-brand-green px-4 py-2 font-heading font-semibold text-brand-cream transition-colors hover:bg-brand-greenLight"
            >
              Login
            </Link>
          )}
          </nav>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-brand-cream/30 lg:hidden"
            aria-expanded={isOpen}
            aria-label="Toggle navigation menu"
          >
            <span className="text-2xl leading-none">{isOpen ? "\u00d7" : "\u2261"}</span>
          </button>
        </div>
      </div>

      {isOpen && (
        <nav className="border-t border-brand-green/40 bg-brand-dark px-4 py-4 lg:hidden">
          <div className="mx-auto flex max-w-6xl flex-col gap-3">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-2 py-2 font-heading transition-colors hover:bg-brand-green/20"
                onClick={() => setIsOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {isLoggedIn ? (
              <>
                <div className="mt-2">
                  <PortalSearch compact onNavigate={() => setIsOpen(false)} />
                </div>
                <LeagueSwitcher onSwitched={() => setIsOpen(false)} />
                <Link
                  href="/portal"
                  className="mt-2 w-fit rounded-md bg-brand-green px-4 py-2 font-heading font-semibold text-brand-cream"
                  onClick={() => setIsOpen(false)}
                >
                  Portal
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="w-fit rounded-md border border-amber-400/50 bg-amber-500/10 px-4 py-2 font-heading font-semibold text-amber-200"
                    onClick={() => setIsOpen(false)}
                  >
                    Admin
                  </Link>
                )}
                {isWriter && (
                  <Link
                    href="/studio"
                    className="w-fit rounded-md border border-brand-green/50 bg-brand-green/10 px-4 py-2 font-heading font-semibold text-brand-greenDark"
                    onClick={() => setIsOpen(false)}
                  >
                    Studio
                  </Link>
                )}
              </>
            ) : (
              <Link
                href="/login"
                className="mt-2 w-fit rounded-md bg-brand-green px-4 py-2 font-heading font-semibold text-brand-cream"
                onClick={() => setIsOpen(false)}
              >
                Login
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
