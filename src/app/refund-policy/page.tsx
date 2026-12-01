import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Refund Policy", description: "Course refunds and account credit (Laambad Balance) on Laambad." };

/** Laambad Refund Policy — course refunds and account credit (text supplied by Laambad). */
export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund Policy"
      intro="Laambad.com · Course refunds and account credit."
      dateLabel="Effective date"
      updated="December 1, 2026"
      sections={[
        {
          title: "Purpose and scope",
          body: [
            "Laambad is committed to providing students with a flexible learning experience. This policy allows students to refund eligible paid courses independently and use the refunded amount to purchase another course on Laambad.com.",
          ],
        },
        {
          title: "Refund eligibility",
          body: ["A course qualifies for a self-service refund only when all of the following conditions are met:"],
          bullets: [
            { label: "14-day refund period", text: "The refund is requested within 14 days of the original course purchase." },
            { label: "Maximum 25% watched", text: "The student has watched no more than 25% of the course content, as recorded by the platform." },
            { label: "One refund per course", text: "The student has never previously refunded the same course, even if it was purchased again." },
          ],
        },
        {
          title: "Refund method: Laambad Balance",
          body: [
            "The amount actually paid for the eligible course is credited to the student’s Laambad Balance. This balance can be applied toward the purchase of another course on Laambad.com. Refunds are not paid in cash, returned to the original payment method, or available for withdrawal, except where required by applicable law.",
          ],
        },
        {
          title: "How to request a refund",
          bullets: [
            { label: "1", text: "Sign in to your Laambad account and locate the purchased course." },
            { label: "2", text: "Select the course refund option and confirm the request." },
            { label: "3", text: "If all eligibility conditions are met, the platform processes the refund and credits your Laambad Balance." },
          ],
        },
        {
          title: "Course access and ineligible requests",
          body: [
            "Once a refund is completed, access to the refunded course is revoked. Self-service refunds are unavailable if the 14-day period has expired, more than 25% of the course has been watched, or the same course has previously been refunded.",
          ],
        },
        {
          title: "Support and applicable rights",
          body: [
            "For assistance with refund eligibility, technical issues or Laambad Balance, students may contact Laambad Support through Laambad.com. Nothing in this policy limits any mandatory consumer rights under applicable law.",
          ],
        },
      ]}
    />
  );
}
