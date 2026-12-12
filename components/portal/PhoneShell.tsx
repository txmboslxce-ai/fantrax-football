"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { LeagueSwitcher, PortalSearch } from "@/components/Navbar";

// Phone-only chrome for the portal (below the md breakpoint): one header,
// a bottom tab bar for the four things people do on a phone, and a "More"
// sheet for everything else. The desktop sidebar in PortalShell is separate
// and unaffected.

type Tab = {
  key: "my-team" | "pickups" | "players" | "matches";
  label: string;
  href: string;
  icon: ReactNode;
};

const iconProps = {
  "aria-hidden": true,
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const TABS: Tab[] = [
  {
    key: "my-team",
    label: "My Team",
    href: "/portal/my-team",
    icon: (
      <svg {...iconProps}>
        <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z" />
      </svg>
    ),
  },
  {
    key: "pickups",
    label: "Pickups",
    href: "/portal/pickups",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    ),
  },
  {
    key: "players",
    label: "Players",
    href: "/portal/players",
    icon: (
      <svg {...iconProps}>
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    ),
  },
  {
    key: "matches",
    label: "Matches",
    href: "/portal/lineups",
    icon: (
      <svg {...iconProps}>
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M4 10h16M9 3v4M15 3v4" />
      </svg>
    ),
  },
];

const MORE_LINKS = [
  { href: "/portal/start-sit", label: "Who do I start?" },
  { href: "/portal/players?tab=waiver", label: "Waiver Wire XI" },
  { href: "/portal/players?tab=form", label: "Form table" },
  { href: "/portal/players?tab=fixtures", label: "Fixture planner" },
  { href: "/portal/injury", label: "Injuries" },
  { href: "/portal/fixtures", label: "Fixtures" },
  { href: "/portal/stats", label: "Stats" },
  { href: "/portal/compare", label: "Compare players" },
  { href: "/portal/teams", label: "Teams" },
  { href: "/portal/advice", label: "Advice" },
  { href: "/portal/transfers", label: "Transfers" },
  { href: "/portal/my-league", label: "My League" },
  { href: "/portal/drafttool", label: "Draft Tool" },
  { href: "/portal?view=full", label: "Dashboard" },
  { href: "/portal/updates", label: "What's new" },
  { href: "/articles", label: "Articles" },
  { href: "/episodes", label: "Episodes" },
];

const TITLES: Array<[string, string]> = [
  ["/portal/my-team", "My Team"],
  ["/portal/pickups", "Pickups"],
  ["/portal/start-sit", "Start or sit"],
  ["/portal/players/", "Player"],
  ["/portal/players", "Players"],
  ["/portal/lineups", "Matches"],
  ["/portal/fixtures/", "Match"],
  ["/portal/fixtures", "Fixtures"],
  ["/portal/injury", "Injuries"],
  ["/portal/stats", "Stats"],
  ["/portal/compare", "Compare"],
  ["/portal/teams", "Teams"],
  ["/portal/advice", "Advice"],
  ["/portal/transfers", "Transfers"],
  ["/portal/my-league", "My League"],
  ["/portal/drafttool", "Draft Tool"],
  ["/portal/updates", "What's New"],
  ["/portal/gw-overview", "Form"],
];

function titleFor(pathname: string, tab: string | null): string {
  if (pathname === "/portal/players" && tab === "waiver") return "Waiver Wire XI";
  if (pathname === "/portal/players" && tab === "form") return "Form table";
  if (pathname === "/portal/players" && tab === "fixtures") return "Fixture planner";
  return TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "Portal";
}

function activeTabFor(pathname: string): Tab["key"] | null {
  if (pathname.startsWith("/portal/my-team") || pathname.startsWith("/portal/start-sit")) return "my-team";
  if (pathname.startsWith("/portal/pickups")) return "pickups";
  if (pathname.startsWith("/portal/players")) return "players";
  if (pathname.startsWith("/portal/lineups") || pathname.startsWith("/portal/fixtures")) return "matches";
  return null;
}

function PhoneShellInner({ email }: { email: string | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  // Panels remember which page they were opened on, so they close by
  // themselves when the page changes.
  const routeKey = `${pathname}?${tab ?? ""}`;
  const [searchOpenOn, setSearchOpenOn] = useState<string | null>(null);
  const [moreOpenOn, setMoreOpenOn] = useState<string | null>(null);
  const searchOpen = searchOpenOn === routeKey;
  const moreOpen = moreOpenOn === routeKey;
  const setSearchOpen = (open: boolean) => setSearchOpenOn(open ? routeKey : null);
  const setMoreOpen = (open: boolean) => setMoreOpenOn(open ? routeKey : null);

  useEffect(() => {
    if (!moreOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [moreOpen]);

  const active = moreOpen ? null : activeTabFor(pathname);
  const title = titleFor(pathname, tab);

  return (
    <>
      <header className="sticky top-0 z-40 bg-brand-dark text-brand-cream md:hidden">
        <div className="flex h-16 items-center gap-3 pl-4 pr-2">
          <Link href="/portal/my-team" prefetch={false} aria-label="My Team" className="shrink-0">
            <Image
              src="/logo-mark.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 rounded-lg border border-brand-cream/30 object-cover"
              priority
            />
          </Link>
          <p className="min-w-0 flex-1 truncate font-heading text-xl font-bold leading-6">{title}</p>
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-expanded={searchOpen}
            aria-label={searchOpen ? "Close search" : "Search players and teams"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md"
          >
            {searchOpen ? (
              <svg {...iconProps}>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg {...iconProps}>
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" />
              </svg>
            )}
          </button>
        </div>
        {searchOpen ? (
          <div data-phone-search className="border-t border-brand-cream/15 px-4 pb-3 pt-3">
            <PortalSearch compact onNavigate={() => setSearchOpen(false)} />
          </div>
        ) : null}
      </header>

      {moreOpen ? (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-brand-cream pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-brand-dark">
            <div className="m-4 rounded-xl bg-brand-green p-4 text-brand-cream">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-creamDark">Your league</p>
              <div className="mt-2">
                <LeagueSwitcher onSwitched={() => setMoreOpen(false)} />
              </div>
              <Link
                href="/portal/my-league"
                prefetch={false}
                onClick={() => setMoreOpen(false)}
                className="mt-2 inline-flex h-11 items-center text-sm font-semibold text-brand-cream underline underline-offset-4"
              >
                Connect or manage leagues
              </Link>
            </div>
            <ul className="border-t border-brand-creamDark bg-white">
              {MORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch={false}
                    onClick={() => setMoreOpen(false)}
                    className="flex h-[52px] items-center justify-between border-b border-brand-creamDark/70 px-4 text-base font-semibold"
                  >
                    {link.label}
                    <svg {...iconProps} width={18} height={18} className="text-slate-500">
                      <path d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="px-4 py-4 text-sm text-slate-600">
              <p className="truncate">{email ?? "Signed in"}</p>
              <form action="/auth/logout" method="post" className="mt-3">
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl border border-brand-dark/30 bg-white text-base font-semibold text-brand-dark"
                >
                  Log out
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Portal"
        className="fixed inset-x-0 bottom-0 z-50 flex border-t border-brand-creamDark bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map((item) => {
          const isActive = active === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              prefetch={false}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-[14px] ${
                isActive ? "font-bold text-brand-green" : "font-semibold text-slate-600"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          aria-expanded={moreOpen}
          className={`flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-[14px] ${
            moreOpen ? "font-bold text-brand-green" : "font-semibold text-slate-600"
          }`}
        >
          <svg {...iconProps}>
            <circle cx="5" cy="12" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="19" cy="12" r="1.5" />
          </svg>
          <span>More</span>
        </button>
      </nav>
    </>
  );
}

export default function PhoneShell({ email }: { email: string | null }) {
  return (
    <Suspense fallback={null}>
      <PhoneShellInner email={email} />
    </Suspense>
  );
}
