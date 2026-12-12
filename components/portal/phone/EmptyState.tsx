import Link from "next/link";

export default function EmptyState({ title, body, href, cta }: { title: string; body: string; href: string; cta: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-brand-cream/60 p-6 text-center">
      <h2 className="font-heading text-2xl font-bold text-brand-dark">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600">{body}</p>
      <Link
        href={href}
        prefetch={false}
        className="mt-5 inline-flex h-12 items-center rounded-xl bg-brand-green px-6 text-base font-semibold text-brand-cream"
      >
        {cta}
      </Link>
    </div>
  );
}
