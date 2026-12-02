import Link from "next/link";
import { FileText } from "lucide-react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";

export type LegalSection = {
  title: string;
  body?: string[];
  /** "Label — text" points */
  bullets?: { label?: string; text: string }[];
  /** paragraphs after the points */
  after?: string[];
};

/** The legal pages of Laambad (one place, used by the footer and the sign-up / apply forms). */
export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms of Use" },
  { href: "/community-guidelines", label: "Community Guidelines" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/instructor-terms", label: "Instructor Terms" },
];

/** A19 — Terms / Privacy / Community guidelines / Instructor terms: one readable page with a contents list. */
export function LegalPage({
  title,
  intro,
  updated,
  dateLabel = "Last updated",
  sections,
  closing,
}: {
  title: string;
  intro: string;
  updated: string;
  dateLabel?: string;
  sections: LegalSection[];
  closing?: string;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <section className="bg-brand-navy text-white">
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-orange-light">
              <FileText className="h-4 w-4" /> Laambad policies
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-white/80">{intro}</p>
            <p className="mt-4 text-xs text-white/60">
              {dateLabel}: {updated}
            </p>
          </div>
        </section>
        <div className="mx-auto grid max-w-5xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:py-14">
          <nav className="hidden lg:block" aria-label="Contents">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Contents</p>
            <ol className="sticky top-24 space-y-1.5 text-sm">
              {sections.map((s, i) => (
                <li key={s.title}>
                  <a href={`#s${i + 1}`} className="text-muted-foreground hover:text-brand">
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <article className="space-y-8">
            {sections.map((s, i) => (
              <section key={s.title} id={`s${i + 1}`} className="scroll-mt-24">
                <h2 className="text-lg font-bold text-foreground">
                  {i + 1}. {s.title}
                </h2>
                <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-foreground/80">
                  {(s.body ?? []).map((p) => (
                    <p key={p.slice(0, 48)}>{p}</p>
                  ))}
                  {s.bullets?.length ? (
                    <ul className="space-y-2 pl-1">
                      {s.bullets.map((b) => (
                        <li key={(b.label ?? "") + b.text.slice(0, 32)} className="flex gap-2.5">
                          <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                          <span>
                            {b.label ? <b className="font-semibold text-foreground">{b.label} — </b> : null}
                            {b.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {(s.after ?? []).map((p) => (
                    <p key={p.slice(0, 48)}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
            {closing ? <p className="rounded-xl border-l-4 border-brand bg-brand-soft/40 px-4 py-3 text-[15px] font-medium text-foreground">{closing}</p> : null}
            <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
              Questions? Write to{" "}
              <a href="mailto:Laambad99@gmail.com" className="font-medium text-brand hover:underline">
                Laambad99@gmail.com
              </a>{" "}
              or call +252 61 0887755. All policies:{" "}
              {LEGAL_LINKS.map((l, i) => (
                <span key={l.href}>
                  <Link href={l.href} className="text-brand hover:underline">
                    {l.label}
                  </Link>
                  {i < LEGAL_LINKS.length - 1 ? " · " : "."}
                </span>
              ))}
            </p>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
