"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import PhoneShell from "@/components/portal/PhoneShell";

type PortalShellProps = {
  email: string | null;
  children: React.ReactNode;
};

type NavItem = {
  href: string;
  label: string;
  locked?: boolean;
};

const navItems: NavItem[] = [
  { href: "/portal", label: "Dashboard" },
  { href: "/portal/players", label: "Players" },
  { href: "/portal/injury", label: "Injuries" },
  { href: "/portal/lineups", label: "Predicted Lineups" },
  { href: "/portal/fixtures", label: "Fixtures" },
  { href: "/portal/transfers", label: "Transfers" },
  { href: "/portal/teams", label: "Teams" },
  { href: "/portal/compare", label: "Compare" },
  { href: "/portal/stats", label: "Stats" },
  { href: "/portal/advice", label: "Advice" },
  { href: "/portal/my-league", label: "My League" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/portal") {
    return pathname === "/portal";
  }
  return pathname.startsWith(href);
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {navItems.map((item) => {
        if (item.locked) {
          return (
            <li key={item.href}>
              <span className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-brand-cream/50">
                {item.label}
                <span aria-hidden="true">🔒</span>
              </span>
            </li>
          );
        }

        const active = isActive(pathname, item.href);

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              prefetch={false}
              onClick={onNavigate}
              className={`block rounded-md px-3 py-2 text-sm font-heading font-semibold transition-colors ${
                active
                  ? "bg-brand-green text-brand-cream"
                  : "text-brand-cream hover:bg-brand-cream/10"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function PortalShell({ email, children }: PortalShellProps) {
  const pathname = usePathname();

  return (
    <div data-portal-shell className="min-h-full">
      <PhoneShell email={email} />

      <div className="flex min-h-full md:min-h-[calc(100vh-8rem)]">
        <aside className="hidden w-56 flex-col border-r border-brand-cream/20 bg-brand-green px-4 py-6 text-brand-cream md:sticky md:top-[69px] md:flex md:h-[calc(100vh-69px)] md:overflow-y-auto">
          <p className="px-3 text-xs font-bold uppercase tracking-widest text-brand-creamDark">Subscriber Portal</p>
          <div className="mt-4 flex-1">
            <NavLinks pathname={pathname} />
          </div>

          <div className="rounded-lg border border-brand-cream/20 bg-brand-dark/70 p-3">
            <p className="truncate text-xs text-brand-creamDark">{email ?? "Unknown user"}</p>
            <form action="/auth/logout" method="post" className="mt-3">
              <button
                type="submit"
                className="w-full rounded-md border border-brand-cream/30 px-3 py-2 text-left text-sm font-semibold text-brand-cream hover:bg-brand-cream/10"
              >
                Logout
              </button>
            </form>
          </div>
        </aside>

        <main className="flex-1 overflow-x-hidden bg-white px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-6 text-brand-dark sm:px-6 md:py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
