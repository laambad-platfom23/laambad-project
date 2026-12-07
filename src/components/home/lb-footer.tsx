"use client";

import Link from "next/link";
import { Facebook, Linkedin, MessageCircle, Youtube } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { LbButton } from "./lb-ui";

const COLUMNS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Courses", href: "/courses" },
      { label: "Books", href: "/books" },
      { label: "Categories", href: "/#categories" },
      { label: "Instructors", href: "/instructors" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact Us", href: `mailto:${LAAMBAD_CONTACT.email}`, external: true },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
      { label: "Refund Policy", href: "/refund-policy" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help Center", href: "/faq" },
      { label: "FAQs", href: "/faq" },
      { label: "Contact Support", href: LAAMBAD_CONTACT.whatsappUrl, external: true },
    ],
  },
];

const SOCIAL = [
  { label: "Facebook", href: LAAMBAD_CONTACT.facebookUrl, icon: Facebook },
  { label: "YouTube", href: LAAMBAD_CONTACT.youtubeUrl, icon: Youtube },
  { label: "LinkedIn", href: LAAMBAD_CONTACT.linkedinUrl, icon: Linkedin },
  { label: "WhatsApp", href: LAAMBAD_CONTACT.whatsappUrl, icon: MessageCircle },
];

/** Website footer (Figma "Laambad · Footer"): navy in both themes, CTA, 3 link columns, socials, big wordmark. */
export function LbFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden rounded-t-[28px] bg-lb-navy text-white sm:rounded-t-[40px]">
      <div className="pointer-events-none absolute -right-48 -top-48 h-[620px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgba(111,141,184,0.22),transparent)]" aria-hidden />
      <div className="relative mx-auto w-full max-w-[1088px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-white/15 py-12 sm:flex-row sm:items-center sm:justify-between sm:py-16">
          <h2 className="m-0 max-w-[600px] text-[clamp(1.75rem,1.2rem+2.2vw,2.75rem)] font-bold leading-[1.18] tracking-[-0.02em] text-white">
            Learn practical skills that turn into <span className="text-lb-orange">real opportunities</span>.
          </h2>
          <LbButton href="/register" className="self-start rounded-full px-6 py-3.5 sm:self-auto">
            Join LAAMBAD
          </LbButton>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-12 sm:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-8">
          <div className="col-span-2 flex flex-col items-start gap-5 sm:col-span-3 lg:col-span-1">
            <Logo size="md" href="/" variant="dark" />
            <p className="m-0 max-w-[300px] text-sm leading-[22px] text-white/70">
              Learn. Build Skills. Grow. LAAMBAD is an e-learning platform that helps learners and professionals gain practical, job-ready skills
              with a modern curriculum.
            </p>
            <div className="flex gap-3">
              {SOCIAL.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 text-white/85 transition-colors hover:border-lb-orange hover:bg-lb-orange hover:text-lb-navy"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </a>
              ))}
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="flex flex-col gap-4">
              <span className="text-[13px] font-semibold uppercase tracking-[0.1em] text-lb-orange">{col.title}</span>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="text-[15px] text-white/80 transition-colors hover:text-lb-orange">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className="text-[15px] text-white/80 transition-colors hover:text-lb-orange">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/15 py-6 text-[13px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <span>© {year} LAAMBAD E-Learning Platform. All rights reserved.</span>
          <span className="flex items-center gap-2">
            Empowering Global Learners
            <span className="h-1 w-1 rounded-full bg-lb-orange" aria-hidden />
            <span className="font-semibold text-lb-orange">Learn. Build Skills. Grow.</span>
          </span>
        </div>
      </div>

      {/* big wordmark, cut off by the bottom edge */}
      <div
        className="pointer-events-none -mb-[0.28em] select-none text-center text-[clamp(4.5rem,18vw,11.875rem)] font-extrabold leading-none tracking-[0.04em] text-white/[0.06]"
        aria-hidden
      >
        LAAMBAD
      </div>
    </footer>
  );
}
