"use client";

import Image from "next/image";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { resolvePartners, type PartnerLogo } from "@/lib/laambad-team";
import { Container, Eyebrow, SectionTitle } from "./lb-ui";

/** One soft colour per partner for the letter mark (until a logo is uploaded in Site CMS). */
const TONES = ["#16A34A", "#F59E0B", "#2563EB", "#0F766E", "#E11D48", "#7C3AED", "#0EA5E9", "#059669"];

function Chip({ p, tone, logo }: { p: PartnerLogo; tone: string; logo: string }) {
  return (
    <span
      title={p.name}
      className="flex h-[60px] shrink-0 items-center gap-2.5 rounded-2xl border border-lb-line bg-lb-card px-6 shadow-lb-card sm:h-[72px] sm:px-7"
    >
      {logo ? (
        <span className="relative block h-9 w-28">
          <Image src={logo} alt={p.name} fill sizes="112px" className="object-contain" unoptimized={logo.startsWith("http")} />
        </span>
      ) : (
        <>
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white"
            style={{ background: tone }}
            aria-hidden
          >
            {p.name.trim()[0]?.toUpperCase()}
          </span>
          {/* partner colour in light; readable light text on navy in dark */}
          <span
            className="whitespace-nowrap text-[15px] font-semibold text-[color:var(--tone)] dark:text-lb-ink/85"
            style={{ ["--tone" as string]: tone }}
          >
            {p.name}
          </span>
        </>
      )}
    </span>
  );
}

/** "Trusted by leading organizations" (Figma "Partners · Marquee"): two rows sliding in opposite directions. */
export function LbPartners() {
  const { data: settings } = useSiteSettings();
  const partners = resolvePartners(settings);
  if (!partners.length) return null;
  const half = Math.ceil(partners.length / 2);
  const rows = [partners.slice(0, half), partners.slice(half).length ? partners.slice(half) : partners.slice(0, half)];

  return (
    <section id="partners" className="scroll-mt-24 overflow-hidden bg-lb-page py-16 sm:py-20 lg:py-[88px]">
      <Container>
        <div className="mx-auto flex max-w-[860px] flex-col items-center gap-3.5 text-center">
          <Eyebrow>Clients &amp; partners</Eyebrow>
          <SectionTitle before="Trusted by leading " highlight="organizations" />
          <p className="m-0 text-[15px] leading-6 text-lb-soft sm:text-base">Building meaningful partnerships to create better learning opportunities.</p>
        </div>
      </Container>

      <div className="lb-fade-x mt-10 flex flex-col gap-4">
        {rows.map((row, r) => (
          <div key={r} className="lb-marquee-wrap flex overflow-hidden">
            {/* the row twice, so the slide loops without a gap */}
            <div
              className={`lb-marquee flex w-max gap-4 pr-4 ${r === 1 ? "lb-marquee-reverse" : ""}`}
              style={{ ["--lb-marquee-time" as string]: `${28 + r * 6}s` }}
            >
              {[...row, ...row, ...row, ...row].map((p, i) => (
                <Chip
                  key={`${p.id}-${i}`}
                  p={p}
                  tone={TONES[(partners.indexOf(p) + TONES.length) % TONES.length]}
                  logo={settings?.[p.imageKey]?.trim() || ""}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
