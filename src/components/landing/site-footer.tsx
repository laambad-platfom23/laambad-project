"use client";

import Link from "next/link";
import { Mail, Phone, MapPin, Globe, Facebook, MessageCircle, Clock, Linkedin, Youtube } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { LAAMBAD_HERO_DESCRIPTION } from "@/lib/laambad-categories";
import { usePublicCategories } from "@/hooks/use-public-categories";
import { subjectCategories } from "@/lib/category-display";
import { LEGAL_LINKS } from "@/components/landing/legal-page";
import { LAAMBAD_CONTACT } from "@/lib/laambad-contact";
import { COOKIE_SETTINGS_EVENT } from "@/components/layout/site-extras";

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.16 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.75a8.19 8.19 0 0 0 4.76 1.52V6.84a4.84 4.84 0 0 1-1.01-.15Z" />
    </svg>
  );
}

const socialLinks = [
  { label: "WhatsApp", href: LAAMBAD_CONTACT.whatsappUrl, icon: MessageCircle },
  { label: "Facebook", href: LAAMBAD_CONTACT.facebookUrl, icon: Facebook },
  { label: "YouTube", href: LAAMBAD_CONTACT.youtubeUrl, icon: Youtube },
  { label: "LinkedIn", href: LAAMBAD_CONTACT.linkedinUrl, icon: Linkedin },
  { label: "TikTok", href: LAAMBAD_CONTACT.tiktokUrl, icon: TikTokIcon },
] as const;

export function SiteFooter() {
  const { data: footerCategories } = usePublicCategories();
  return (
    <footer className="border-t border-white/10 bg-brand-navy pt-14 pb-10 text-slate-300 dark:bg-brand-navy-deep">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo size="sm" href="/" variant="dark" className="mb-4" />
            <p className="max-w-sm text-sm leading-relaxed text-slate-300">{LAAMBAD_HERO_DESCRIPTION}</p>
            <div className="mt-6 space-y-3 text-sm">
              <a
                href={`tel:${LAAMBAD_CONTACT.phonePrimaryTel}`}
                className="flex items-center gap-3 text-slate-200 transition-colors hover:text-brand-orange-light"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-orange/25 bg-white/10 text-brand-orange-bright">
                  <Phone className="h-4 w-4" aria-hidden />
                </span>
                <span className="font-medium tabular-nums">{LAAMBAD_CONTACT.phonesDisplay}</span>
              </a>
              <a
                href={`mailto:${LAAMBAD_CONTACT.email}`}
                className="flex items-center gap-3 text-slate-200 transition-colors hover:text-brand-orange-light"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-orange/25 bg-white/10 text-brand-orange-bright">
                  <Mail className="h-4 w-4" aria-hidden />
                </span>
                <span className="break-all font-medium">{LAAMBAD_CONTACT.email}</span>
              </a>
              <a
                href={LAAMBAD_CONTACT.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-slate-200 transition-colors hover:text-brand-orange-light"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-orange/25 bg-white/10 text-brand-orange-bright">
                  <Globe className="h-4 w-4" aria-hidden />
                </span>
                <span className="font-medium">{LAAMBAD_CONTACT.website}</span>
              </a>
              <div className="flex items-center gap-3 text-slate-200">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-orange/25 bg-white/10 text-brand-orange-bright">
                  <MapPin className="h-4 w-4" aria-hidden />
                </span>
                <span className="font-medium">{LAAMBAD_CONTACT.address}</span>
              </div>
              <div className="flex items-center gap-3 text-slate-200">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-orange/25 bg-white/10 text-brand-orange-bright">
                  <Clock className="h-4 w-4" aria-hidden />
                </span>
                <span className="font-medium">{LAAMBAD_CONTACT.hours}</span>
              </div>
            </div>
          </div>
          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Courses</h4>
            <ul className="space-y-2.5 text-sm">
              {subjectCategories(footerCategories, 6).map((cat) => (
                <li key={cat.slug}>
                  <Link
                    href={`/courses?category=${cat.slug}`}
                    className="transition-colors hover:text-brand-orange-light"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Platform</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/courses" className="transition-colors hover:text-brand-orange-light">
                  Browse Courses
                </Link>
              </li>
              <li>
                <Link href="/learning-paths" className="transition-colors hover:text-brand-orange-light">
                  Learning paths
                </Link>
              </li>
              <li>
                <Link href="/diplomas" className="transition-colors hover:text-brand-orange-light">
                  Diplomas
                </Link>
              </li>
              <li>
                <Link href="/books" className="transition-colors hover:text-brand-orange-light">
                  E-Books
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition-colors hover:text-brand-orange-light">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/providers" className="transition-colors hover:text-brand-orange-light">
                  Training providers
                </Link>
              </li>
              <li>
                <Link href="/instructor/apply" className="transition-colors hover:text-brand-orange-light">
                  Become a Teacher
                </Link>
              </li>
              <li>
                <Link href="/dashboard/affiliate" className="transition-colors hover:text-brand-orange-light">
                  Affiliate program
                </Link>
              </li>
              <li>
                <a href={`mailto:${LAAMBAD_CONTACT.email}`} className="transition-colors hover:text-brand-orange-light">
                  Contact
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">Support</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/faq" className="transition-colors hover:text-brand-orange-light">
                  Help Center
                </Link>
              </li>
              <li>
                <a href={LAAMBAD_CONTACT.whatsappUrl} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-brand-orange-light">
                  WhatsApp support
                </a>
              </li>
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-brand-orange-light">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/faq#questions" className="transition-colors hover:text-brand-orange-light">
                  FAQ
                </Link>
              </li>
              <li>
                {/* A38: cookies are on by default; this opens the note to turn them off (or on again) */}
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))}
                  className="transition-colors hover:text-brand-orange-light"
                >
                  Cookie settings
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-6 border-t border-white/10 pt-8 sm:flex-row">
          <p className="text-center text-sm text-slate-400 sm:text-left">
            &copy; {new Date().getFullYear()} Laambad — E-learning platform. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
            {socialLinks.map(({ label, href, icon: Icon }) => (
              <a
                key={`bar-${label}`}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors",
                  "hover:border-brand-orange/50 hover:bg-brand-navy-soft/15 hover:text-brand-orange-light",
                )}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
