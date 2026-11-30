import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";

export const metadata: Metadata = { title: "Terms of Use", description: "The terms for using Laambad and its courses." };

/** Laambad Terms of Use (accepted when creating an account) — text supplied by Laambad. */
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Use"
      intro="Laambad provides an online learning environment where instructors publish educational content and learners access courses and related services. By registering or using laambad.com, you agree to these Terms and applicable laws. Instructors are also subject to the Instructor Terms, and personal data is governed by the Privacy Policy."
      dateLabel="Effective date"
      updated="November 24, 2026"
      sections={[
        {
          title: "User accounts",
          body: [
            "Users must provide accurate account information, maintain password security and take responsibility for account activity. Account sharing, transfer and unauthorized access are prohibited. Laambad may monitor login and device activity and restrict suspicious accounts. Account recovery requires proof of ownership; accounts of deceased users may be closed.",
            "Users must be at least 16 and meet applicable legal requirements for contracting independently; younger users require parent or guardian supervision and consent. Accounts inactive for six consecutive months may be restricted or deleted, with notice where appropriate.",
          ],
        },
        {
          title: "Enrollment and content access",
          body: [
            "Free and paid course enrollments grant a personal, non-transferable license, not ownership. Learners receive lifetime access to enrolled course materials without expiration or additional renewal or extension fees, subject to these Terms. Lifetime access applies for as long as Laambad operates and retains the course, and does not guarantee ongoing instructor support or mentoring. Content may be removed for legal or contractual reasons.",
            "Lifetime course access remains subject to compliance with these Terms. Where separate subscription services are offered, their access and billing follow the selected plan. Automatic renewals may be canceled before the next billing cycle; current-cycle payments are non-refundable, subject to applicable law.",
          ],
        },
        {
          title: "Pricing and payments",
          body: [
            "Prices and currencies may vary by location. Circumventing regional pricing through VPNs, proxies or similar methods is prohibited and may result in account restrictions.",
          ],
        },
        {
          title: "Acceptable use and content protection",
          body: [
            "Users must respect others, comply with applicable laws and submit only content they are authorized to share. Harassment, unlawful content, dishonest reviews, piracy, unauthorized downloading, recording, copying, resale or distribution are prohibited. Laambad may limit devices and simultaneous streams, end sessions, remove content or suspend accounts. Copyright violations may result in legal action.",
          ],
        },
        {
          title: "Intellectual property",
          body: [
            "Users retain ownership of content they submit. By posting content, reviews, comments or suggestions, users authorize Laambad to use, adapt, distribute and promote that material in connection with its services. Instructor course licensing is governed by the Instructor Terms. Course licenses must be obtained through Laambad.",
          ],
        },
        {
          title: "Refunds and fraudulent transactions",
          body: [
            "Refund requests may be submitted within fourteen calendar days of the original payment. After this period, payments are non-refundable except where required by law. Subscription payments for the current billing cycle are non-refundable, subject to applicable law. Laambad may investigate payment fraud, abusive chargebacks or refund manipulation and suspend accounts involved in such activity.",
          ],
        },
        {
          title: "Learning content and user safety",
          body: [
            "Instructor content, including AI-assisted material, is provided for learning purposes without guarantees of accuracy, completeness or suitability. Users should independently verify important information and exercise care when applying health, exercise or other high-risk guidance. Users should protect personal information and report abusive content or conduct. Laambad may moderate discussions, reviews and other interactions. Third-party websites are governed by their own terms and privacy policies.",
          ],
        },
        {
          title: "Service availability and liability",
          body: [
            "Services may be interrupted by maintenance, technical failures, security incidents or events beyond reasonable control, including disasters, cyberattacks, government restrictions, power outages and internet failures. To the extent permitted by law, Laambad is not responsible for losses arising from reliance on instructor content, third-party services or user interactions.",
          ],
        },
        {
          title: "Relationship and termination",
          body: [
            "Use of the platform does not create an employment, agency, partnership or joint venture relationship. Laambad may restrict, suspend or terminate access for violations, fraud, abuse or threats to community safety, subject to applicable law.",
          ],
        },
        {
          title: "Updates and contact",
          body: [
            "Laambad may revise these Terms and will communicate material changes through the platform or registered email. Changes take effect on publication unless otherwise stated. For questions, complaints or refund requests, use the official support channel published on laambad.com.",
          ],
        },
      ]}
    />
  );
}
