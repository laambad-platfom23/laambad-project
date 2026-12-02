import type { Metadata } from "next";
import { ChevronDown, HelpCircle, MessageCircle } from "lucide-react";
import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { publicList } from "@/server/services/faqs";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";

export const metadata: Metadata = { title: "Help Center & FAQ", description: "Answers to common questions about Laambad: accounts, payments, courses and certificates." };
// A23: read the FAQ on every request — a question saved on Dashboard → FAQ shows at once (it was a 5-minute cached page)
export const dynamic = "force-dynamic";

/** A21: the Help Center — the questions and answers an admin writes on Dashboard → FAQ. */
export default async function FaqPage() {
  const { data } = await publicList().catch(() => ({ data: [] as Awaited<ReturnType<typeof publicList>>["data"] }));
  const groups = new Map<string, typeof data>();
  for (const f of data) groups.set(f.category, [...(groups.get(f.category) ?? []), f]);
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand">Help Center</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold tracking-tight text-brand-navy dark:text-white sm:text-4xl">
            <HelpCircle className="h-8 w-8 text-brand" /> Frequently asked questions
          </h1>
          <p className="mt-2 text-muted-foreground">Accounts, payments, courses and certificates. Can&apos;t find your answer? Write to us on WhatsApp.</p>
          {groups.size > 1 ? (
            <nav className="mt-6 flex flex-wrap gap-2" aria-label="Topics">
              {[...groups.keys()].map((c) => (
                <a key={c} href={`#${encodeURIComponent(c)}`} className="rounded-full border px-3 py-1 text-sm hover:bg-muted">
                  {c}
                </a>
              ))}
            </nav>
          ) : null}
          <div id="questions" className="mt-8 space-y-8">
            {!data.length ? (
              <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">The questions are being written. Please contact us meanwhile.</p>
            ) : (
              [...groups.entries()].map(([c, list]) => (
                <section key={c} id={encodeURIComponent(c)} className="scroll-mt-28">
                  <h2 className="mb-3 text-lg font-bold">{c}</h2>
                  <div className="divide-y rounded-2xl border">
                    {list.map((f) => (
                      <details key={f.id} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                          {f.question}
                          <ChevronDown className="h-4 w-4 shrink-0 transition group-open:rotate-180" />
                        </summary>
                        <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{f.answer}</p>
                      </details>
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-3 rounded-2xl bg-brand-navy p-6 text-white">
            <MessageCircle className="h-6 w-6 text-brand-orange-light" />
            <p className="flex-1">Still need help? Our team answers on WhatsApp and e-mail.</p>
            <a
              href={`https://wa.me/${LAAMBAD_CONTACT.phonePrimaryTel.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-brand-orange px-5 py-2 text-sm font-bold hover:bg-brand-orange-hover"
            >
              WhatsApp us
            </a>
            <a href={`mailto:${LAAMBAD_CONTACT.email}`} className="rounded-full border border-white/40 px-5 py-2 text-sm font-bold hover:bg-white/10">
              E-mail
            </a>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
