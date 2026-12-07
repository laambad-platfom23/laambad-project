"use client";

import { MessageCircle, ShieldCheck } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { isAdminUser } from "@/lib/auth-routing";
import { PageTitle } from "@/components/dashboard/page-header";
import { WhatsappTemplatesCard } from "@/components/dashboard/whatsapp-templates-card";
import { WhatsappHealthCard } from "@/components/dashboard/whatsapp-health-card";

/**
 * Admin WhatsApp page (A61 tidy-up): automatic WhatsApp through Twilio — status + sends, then the message
 * templates. The old manual "Open WhatsApp" contact lists (A2) were removed: every message now goes out
 * automatically with an approved template.
 */
export default function WhatsappPage() {
  const user = useAuthStore((s) => s.user);
  if (!isAdminUser(user)) return <p className="py-16 text-center text-muted-foreground">Admins only.</p>;

  return (
    <div className="space-y-6">
      <div>
        <PageTitle icon={MessageCircle}>WhatsApp</PageTitle>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-success" />
          Login codes and course updates are sent automatically from the Laambad WhatsApp number, with WhatsApp-approved templates.
        </p>
      </div>

      <WhatsappHealthCard />

      <WhatsappTemplatesCard />
    </div>
  );
}
