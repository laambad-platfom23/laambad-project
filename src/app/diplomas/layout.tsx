import { MarketingSiteHeader } from "@/components/landing/marketing-site-header";
import { SiteFooter } from "@/components/landing/site-footer";

/** Phase 2: diplomas and learning paths are shown on the public website (like /courses and /books). */
export default function ProgramsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-background">
      <MarketingSiteHeader showPromo={false} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
