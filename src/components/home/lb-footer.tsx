"use client";

import Link from "next/link";
import { Clock, Facebook, Linkedin, Mail, MapPin, MessageCircle, Phone, Youtube } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { usePublicCategories } from "@/hooks/use-public-categories";
import { subjectCategories } from "@/lib/category-display";
import { LEGAL_LINKS } from "@/components/landing/legal-page";
import { COOKIE_SETTINGS_EVENT } from "@/components/layout/site-extras";
import { LbButton } from "./lb-ui";

type FooterLink = { label: string; href: string; external?: boolean };

const EXPLORE: FooterLink[] = [
  { label: "Courses", href: "/courses" },
  { label: "E-Books", href: "/books" },
  { label: "Exam prep", href: "/exam-prep" },
  { label: "Diplomas", href: "/diplomas" },
  { label: "Learning paths", href: "/learning-paths" },
  { label: "Instructors", href: "/instructors" },
  { label: "Leaderboard", href: "/leaderboard" },
];

const COMPANY: FooterLink[] = [
  { label: "About Us", href: "/about" },
  { label: "Training providers", href: "/providers" },
  { label: "Become an instructor", href: "/instructor/apply" },
  { label: "Affiliate program", href: "/dashboard/affiliate" },
  { label: "Contact Us", href: `mailto:${LAAMBAD_CONTACT.email}`, external: true },
];

const SUPPORT: FooterLink[] = [
  { label: "Help Center / FAQ", href: "/faq" },
  { label: "WhatsApp support", href: LAAMBAD_CONTACT.whatsappUrl, external: true },
  ...LEGAL_LINKS.map((l) => ({ label: l.label, href: l.href })),
];

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.16 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.75a8.19 8.19 0 0 0 4.76 1.52V6.84a4.84 4.84 0 0 1-1.01-.15Z" />
    </svg>
  );
}

const SOCIAL = [
  { label: "Facebook", href: LAAMBAD_CONTACT.facebookUrl, icon: Facebook },
  { label: "YouTube", href: LAAMBAD_CONTACT.youtubeUrl, icon: Youtube },
  { label: "LinkedIn", href: LAAMBAD_CONTACT.linkedinUrl, icon: Linkedin },
  { label: "TikTok", href: LAAMBAD_CONTACT.tiktokUrl, icon: TikTokIcon },
  { label: "WhatsApp", href: LAAMBAD_CONTACT.whatsappUrl, icon: MessageCircle },
];

const linkCls = "text-[15px] text-white/80 transition-colors hover:text-lb-orange";

function FooterItem({ l }: { l: FooterLink }) {
  return l.external ? (
    <a href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className={linkCls}>
      {l.label}
    </a>
  ) : (
    <Link href={l.href} className={linkCls}>
      {l.label}
    </Link>
  );
}

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title} className="flex flex-col gap-4">
      <span className="text-[13px] font-semibold uppercase tracking-[0.1em] text-lb-orange">{title}</span>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">{children}</ul>
    </nav>
  );
}

/**
 * Website footer (Figma "Laambad · Footer"): navy in both themes, CTA, contact details, link columns (all the links of
 * the old footer: categories, platform, company, support + legal, cookie settings), socials and the big wordmark.
 */
export function LbFooter() {
  const year = new Date().getFullYear();
  const { data: categories } = usePublicCategories();
  const topCategories = subjectCategories(categories, 6);

  return (
    <footer className="lb-on-navy relative overflow-hidden rounded-t-[28px] bg-lb-navy text-white sm:rounded-t-[40px]">
      <div className="pointer-events-none absolute -right-48 -top-48 h-[620px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgba(111,141,184,0.22),transparent)]" aria-hidden />
      <div className="relative mx-auto w-full max-w-[1180px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-white/15 py-12 sm:flex-row sm:items-center sm:justify-between sm:py-16">
          <h2 className="m-0 max-w-[600px] text-[clamp(1.75rem,1.2rem+2.2vw,2.75rem)] font-bold leading-[1.18] tracking-[-0.02em] text-white">
            Learn practical skills that turn into <span className="text-lb-orange">real opportunities</span>.
          </h2>
          <LbButton href="/register" className="self-start rounded-full px-6 py-3.5 sm:self-auto">
            Join LAAMBAD
          </LbButton>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-12 sm:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.1fr] lg:gap-8">
          <div className="col-span-2 flex flex-col items-start gap-5 sm:col-span-3 lg:col-span-1">
            <Logo size="md" href="/" variant="dark" />
            <p className="m-0 max-w-[320px] text-sm leading-[22px] text-white/70">
              Learn. Build Skills. Grow. LAAMBAD is an e-learning platform that helps learners and professionals gain practical, job-ready
              skills with a modern curriculum.
            </p>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm text-white/80">
              <li>
                <a href={`tel:${LAAMBAD_CONTACT.phonePrimaryTel}`} className="inline-flex items-center gap-2.5 tabular-nums transition-colors hover:text-lb-orange">
                  <Phone className="h-4 w-4 text-lb-orange" aria-hidden /> {LAAMBAD_CONTACT.phonesDisplay}
                </a>
              </li>
              <li>
                <a href={`mailto:${LAAMBAD_CONTACT.email}`} className="inline-flex items-center gap-2.5 break-all transition-colors hover:text-lb-orange">
                  <Mail className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {LAAMBAD_CONTACT.email}
                </a>
              </li>
              <li className="inline-flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {LAAMBAD_CONTACT.address}
              </li>
              <li className="inline-flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-lb-orange" aria-hidden /> {LAAMBAD_CONTACT.hours}
              </li>
            </ul>
            <div className="flex flex-wrap gap-3">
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

          <Column title="Explore">
            {EXPLORE.map((l) => (
              <li key={l.href}>
                <FooterItem l={l} />
              </li>
            ))}
          </Column>

          <Column title="Categories">
            {topCategories.map((c) => (
              <li key={c.slug}>
                <FooterItem l={{ label: c.name, href: `/courses?category=${c.slug}` }} />
              </li>
            ))}
            <li>
              <FooterItem l={{ label: "All categories", href: "/#categories" }} />
            </li>
          </Column>

          <Column title="Company">
            {COMPANY.map((l) => (
              <li key={l.label}>
                <FooterItem l={l} />
              </li>
            ))}
          </Column>

          <Column title="Support">
            {SUPPORT.map((l) => (
              <li key={l.label}>
                <FooterItem l={l} />
              </li>
            ))}
            <li>
              {/* A38: cookies are on by default; this opens the note to turn them off (or on again) */}
              <button type="button" onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))} className={linkCls}>
                Cookie settings
              </button>
            </li>
          </Column>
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
        className="font-brand pointer-events-none -mb-[0.28em] select-none text-center text-[clamp(4.5rem,18vw,11.875rem)] font-extrabold leading-none tracking-[0.04em] text-white/[0.06]"
        aria-hidden
      >
        LAAMBAD
      </div>
    </footer>
  );
}
