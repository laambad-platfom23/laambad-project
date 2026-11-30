import Link from "next/link";
import { FileText } from "lucide-react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";

export type LegalSection = { title: string; body: string[] };

/** A19 — Terms / Privacy / Instructor terms: one readable page with a contents list. */
export function LegalPage({ title, intro, updated, sections }: { title: string; intro: string; updated: string; sections: LegalSection[] }) {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <section className="bg-[#0B1F3A] text-white">
          <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#FF8A66]">
              <FileText className="h-4 w-4" /> Laambad legal
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-white/80">{intro}</p>
            <p className="mt-4 text-xs text-white/60">Last updated: {updated}</p>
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
                  {s.body.map((p) => (
                    <p key={p.slice(0, 40)}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
            <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
              Questions? Write to <a href="mailto:Laambad99@gmail.com" className="font-medium text-brand hover:underline">Laambad99@gmail.com</a> or call +252 61 0887755. See also the{" "}
              <Link href="/terms" className="text-brand hover:underline">Terms of service</Link>, the{" "}
              <Link href="/privacy" className="text-brand hover:underline">Privacy policy</Link> and the{" "}
              <Link href="/instructor-terms" className="text-brand hover:underline">Instructor terms</Link>.
            </p>
          </article>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
